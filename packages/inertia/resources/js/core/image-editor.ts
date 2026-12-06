// The framework-free part of the file upload field's image editor, loaded on demand with it: the file rules, and the
// two engines behind Filament's editor markup (`fi-fo-file-upload-editor`): Filament's Cropper.js editor (the
// FilePond interface, as Blade has it) and UI SDK's image cropper (the default interface), driven through a
// controller from `createImageCropperController()`.
import { cropImage } from '@ui-sdk/core/image'
import Cropper from 'cropperjs'

export type ImageEditorConfig = {
    isExplicitlyEnabled: boolean
    automaticallyOpenForAspectRatio: number | null
    resizeWidth: string | null
    resizeHeight: string | null
    shouldConfirmSvgEditing: boolean
    confirmSvgEditingMessage: string
    disabledSvgEditingMessage: string
    fields: Array<{
        key: 'x' | 'y' | 'width' | 'height' | 'rotate'
        label: string
        unit: string
    }>
    actions: Array<
        Array<{ label: string; icon: string | null; handler: string }>
    >
    aspectRatiosLabel: string
    setAspectRatioLabel: string
    resetClass: string
    saveClass: string
    editLabel: string
}

/** What the editor is opened with (the field's props, as both interfaces pass them). */
export type ImageEditorOptions = {
    file: File
    config: ImageEditorConfig
    aspectRatios: Record<string, number | 'NaN'>
    hasCircleCropper: boolean
    isAvatar: boolean
    viewportWidth: number | null
    viewportHeight: number | null
    mode: number
    emptyFillColor: string | null
}

export type ImageEditorField = 'x' | 'y' | 'width' | 'height' | 'rotate'

/** What the control panel drives, whichever engine is behind it. */
export type ImageEditorEngine = {
    run: (handler: string) => void
    setAspectRatio: (ratio: number) => void
    setField: (key: ImageEditorField, value: number) => void
    reset: () => void
    save: () => Promise<File | null>
}

/** The name of an edited file, as Filament versions it: `photo.png` becomes `photo-v1.png`, then `photo-v2.png`. */
export function editedFileName(name: string, isPng: boolean): string {
    const dot = name.lastIndexOf('.')
    let base = dot > 0 ? name.slice(0, dot) : name
    let extension = dot > 0 ? name.slice(dot + 1) : 'png'

    if (extension === 'svg' || isPng) {
        extension = isPng ? 'png' : extension === 'svg' ? 'png' : extension
    }

    base = /-v(\d+)/.test(base)
        ? base.replace(/-v(\d+)/, (_, number) => `-v${Number(number) + 1}`)
        : `${base}-v1`

    return `${base}.${extension}`
}

/**
 * Whether a file may be opened in the editor, with the SVG rules of `loadEditor()`: an SVG needs `editableSvgs()`,
 * and confirmation when asked for.
 */
export function canOpenImageEditor(
    file: File,
    config: ImageEditorConfig,
    canEditSvgs: boolean,
): boolean {
    if (file.type !== 'image/svg+xml') {
        return true
    }

    if (!canEditSvgs) {
        window.alert(config.disabledSvgEditingMessage)

        return false
    }

    return (
        !config.shouldConfirmSvgEditing ||
        window.confirm(config.confirmSvgEditingMessage)
    )
}

/** Whether an image has the aspect ratio the field opens the editor for (`automaticallyOpenImageEditorForAspectRatio()`). */
export function hasAspectRatio(
    file: File,
    ratio: number | null,
): Promise<boolean> {
    if (!ratio || !file.type.startsWith('image/')) {
        return Promise.resolve(true)
    }

    return new Promise((resolve) => {
        const image = new Image()
        const url = URL.createObjectURL(file)

        image.onload = () => {
            URL.revokeObjectURL(url)
            resolve(Math.abs(image.width / image.height - ratio) <= 0.01)
        }
        image.onerror = () => {
            URL.revokeObjectURL(url)
            resolve(true)
        }
        image.src = url
    })
}

function roundedCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height

    const context = canvas.getContext('2d')!
    context.imageSmoothingEnabled = true
    context.drawImage(source, 0, 0, source.width, source.height)
    context.globalCompositeOperation = 'destination-in'
    context.beginPath()
    context.ellipse(
        source.width / 2,
        source.height / 2,
        source.width / 2,
        source.height / 2,
        0,
        0,
        2 * Math.PI,
    )
    context.fill()

    return canvas
}

const toNumber = (value: string | null): number | undefined =>
    value ? Number.parseFloat(value) || undefined : undefined

export function chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = []

    for (let index = 0; index < items.length; index += size) {
        chunks.push(items.slice(index, index + size))
    }

    return chunks
}

/** The editor's starting ratio, its output type and name, and its aspect ratio buttons. */
export function imageEditorSetup(options: ImageEditorOptions) {
    const isPng =
        options.hasCircleCropper || options.file.type === 'image/svg+xml'

    return {
        initialRatio:
            options.config.automaticallyOpenForAspectRatio ??
            (options.viewportWidth && options.viewportHeight
                ? options.viewportWidth / options.viewportHeight
                : undefined),
        outputType: isPng ? 'image/png' : options.file.type,
        outputName: editedFileName(options.file.name, isPng),
        ratios: Object.entries(options.aspectRatios ?? {}),
        /** UI SDK's `frame` mode (the image pans under a fixed selection) for avatars, circles and view modes 2 and 3. */
        isFrame:
            options.isAvatar || options.hasCircleCropper || options.mode >= 2,
        isRound: options.hasCircleCropper || options.isAvatar,
    }
}

/** An aspect ratio button's value (`NaN` frees it). */
export function aspectRatioValue(ratio: number | 'NaN'): number {
    return ratio === 'NaN' ? Number.NaN : Number(ratio)
}

/**
 * Filament's Cropper.js editor (`initEditor()` and `saveEditor()` of the FilePond component), with Blade's options.
 * The control panel's actions run their Cropper.js call on it, as their Alpine click handlers do.
 */
export function createCropperEngine(
    image: HTMLImageElement,
    options: ImageEditorOptions,
    onData: (data: Record<string, number>) => void,
): ImageEditorEngine & { destroy: () => void } {
    const { initialRatio, outputType, outputName } = imageEditorSetup(options)

    const cropper = new Cropper(image, {
        aspectRatio: initialRatio ?? Number.NaN,
        autoCropArea: 1,
        center: true,
        cropBoxResizable: true,
        guides: true,
        highlight: true,
        responsive: true,
        toggleDragModeOnDblclick: true,
        viewMode: options.mode as Cropper.ViewMode,
        wheelZoomRatio: 0.02,
        crop: (event) =>
            onData({
                x: event.detail.x,
                y: event.detail.y,
                width: event.detail.width,
                height: event.detail.height,
                rotate: event.detail.rotate,
            }),
    })

    return {
        destroy: () => cropper.destroy(),
        run: (handler) => new Function('editor', handler)(cropper),
        setAspectRatio: (ratio) => cropper.setAspectRatio(ratio),
        setField: (key, value) =>
            key === 'rotate'
                ? cropper.rotateTo(value)
                : cropper.setData({ ...cropper.getData(true), [key]: value }),
        reset: () => cropper.reset(),
        save: () =>
            new Promise((resolve) => {
                let canvas = cropper.getCroppedCanvas({
                    fillColor: options.emptyFillColor ?? 'transparent',
                    height: toNumber(options.config.resizeHeight),
                    width: toNumber(options.config.resizeWidth),
                    imageSmoothingEnabled: true,
                    imageSmoothingQuality: 'high',
                })

                if (options.hasCircleCropper) {
                    canvas = roundedCanvas(canvas)
                }

                canvas.toBlob(
                    (blob) =>
                        resolve(
                            blob
                                ? new File([blob], outputName, {
                                      type: outputType,
                                      lastModified: Date.now(),
                                  })
                                : null,
                        ),
                    outputType,
                )
            }),
    }
}

/** The part of UI SDK's image cropper controller the editor uses (React's and Vue's are the same core object). */
type CropperController = {
    getCrop: () => any
    setCrop: (crop: any) => void
    getZoom: () => number
    setZoom: (zoom: number) => void
    rotate: (direction: 1 | -1) => void
    flip: (direction: 'horizontal' | 'vertical') => void
}

/**
 * UI SDK's image cropper as the editor's engine. Filament's options map as far as they can: the aspect ratio, the
 * circle cropper (a round selection and a round PNG), the resize width and height, and the control panel's zoom, move,
 * rotate and flip actions, parsed from their Cropper.js calls. Cropper's drag modes have no counterpart, and rotation
 * is in quarter turns. `setAspectRatio` and `reset` are the adapter's (they re-render the cropper).
 */
export function createUiSdkEngine(
    controller: CropperController,
    source: string,
    options: ImageEditorOptions,
    {
        setAspectRatio,
        reset,
    }: {
        setAspectRatio: (ratio: number | undefined) => void
        reset: () => void
    },
): ImageEditorEngine {
    const { outputType, outputName } = imageEditorSetup(options)

    const shift = (dx: number, dy: number) => {
        const crop = controller.getCrop()

        if (crop) {
            controller.setCrop({ ...crop, x: crop.x - dx, y: crop.y - dy })
        }
    }

    return {
        run: (handler) => {
            const call = handler.replace(/\s/g, '')
            const zoom = call.match(/^editor\.zoom\((-?[\d.]+)\)$/)
            const move = call.match(/^editor\.move\((-?\d+),(-?\d+)\)$/)
            const rotate = call.match(/^editor\.rotate\((-?\d+)\)$/)

            if (zoom) {
                controller.setZoom(controller.getZoom() + Number(zoom[1]))
            } else if (call === 'editor.zoomTo(1)') {
                controller.setZoom(1)
            } else if (move) {
                shift(Number(move[1]), Number(move[2]))
            } else if (rotate) {
                controller.rotate(Number(rotate[1]) < 0 ? -1 : 1)
            } else if (call.startsWith('editor.scaleX(')) {
                controller.flip('horizontal')
            } else if (call.startsWith('editor.scaleY(')) {
                controller.flip('vertical')
            }
        },
        setAspectRatio: (ratio) =>
            setAspectRatio(Number.isNaN(ratio) ? undefined : ratio),
        setField: (field, value) => {
            const crop = controller.getCrop()

            if (!crop) {
                return
            }

            if (field === 'rotate') {
                const turns =
                    (((Math.round(value / 90) -
                        Math.round((crop.rotation ?? 0) / 90)) %
                        4) +
                        4) %
                    4

                for (let turn = 0; turn < turns; turn++) {
                    controller.rotate(1)
                }

                return
            }

            controller.setCrop({ ...crop, [field]: value })
        },
        reset,
        save: async () => {
            const crop = controller.getCrop()

            if (!crop) {
                return null
            }

            const file = await cropImage(source, crop, {
                type: outputType as 'image/png',
                width: toNumber(options.config.resizeWidth),
                height: toNumber(options.config.resizeHeight),
                shape: options.hasCircleCropper ? 'circle' : undefined,
                name: outputName,
            })

            return new File([file], outputName, {
                type: file.type || outputType,
                lastModified: Date.now(),
            })
        },
    }
}

/** The crop as the control panel's fields show it. */
export function cropFields(crop: {
    x: number
    y: number
    width: number
    height: number
    rotation?: number
}): Record<string, number> {
    return {
        x: crop.x,
        y: crop.y,
        width: crop.width,
        height: crop.height,
        rotate: crop.rotation ?? 0,
    }
}
