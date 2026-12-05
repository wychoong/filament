// The image editor of the file upload field, loaded on demand: Filament's editor markup (`fi-fo-file-upload-editor`)
// around either Filament's Cropper.js editor (the FilePond interface, as Blade has it) or UI SDK's image cropper (the
// default interface).
import { cropImage } from '@ui-sdk/react/image'
import {
    createImageCropperController,
    ImageCropper,
    ImageCropperGrid,
    ImageCropperHandle,
    ImageCropperImage,
    ImageCropperSelection,
    ImageCropperViewport,
    type ImageCrop,
} from '@ui-sdk/react/image-cropper'
import Cropper from 'cropperjs'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { classNames } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'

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

export type ImageEditorProps = {
    file: File
    engine: 'cropper' | 'ui-sdk'
    config: ImageEditorConfig
    aspectRatios: Record<string, number | 'NaN'>
    hasCircleCropper: boolean
    isAvatar: boolean
    viewportWidth: number | null
    viewportHeight: number | null
    mode: number
    emptyFillColor: string | null
    labels: { save: string; cancel: string; reset: string }
    onSave: (file: File) => void
    onCancel: () => void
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

type Engine = {
    run: (handler: string) => void
    setAspectRatio: (ratio: number) => void
    setField: (
        key: 'x' | 'y' | 'width' | 'height' | 'rotate',
        value: number,
    ) => void
    reset: () => void
    save: () => Promise<File | null>
}

/**
 * Filament's image editor markup, with the control panel when `imageEditor()` was enabled explicitly, or only the
 * image and the save and cancel buttons when it opens to fix an aspect ratio.
 */
export default function ImageEditor(props: ImageEditorProps) {
    const { config, file } = props
    const [source, setSource] = useState<string | null>(null)
    const [fields, setFields] = useState<Record<string, number>>({})
    const [currentRatio, setCurrentRatio] = useState<string | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const engine = useRef<Engine | null>(null)

    useEffect(() => {
        const url = URL.createObjectURL(file)
        setSource(url)

        return () => URL.revokeObjectURL(url)
    }, [file])

    const initialRatio =
        config.automaticallyOpenForAspectRatio ??
        (props.viewportWidth && props.viewportHeight
            ? props.viewportWidth / props.viewportHeight
            : undefined)
    const isPng = props.hasCircleCropper || file.type === 'image/svg+xml'
    const outputType = isPng ? 'image/png' : file.type
    const outputName = editedFileName(file.name, isPng)

    const save = async () => {
        if (!engine.current || isSaving) {
            return
        }

        setIsSaving(true)

        try {
            const edited = await engine.current.save()

            if (edited) {
                props.onSave(edited)
            }
        } finally {
            setIsSaving(false)
        }
    }

    const ratios = Object.entries(props.aspectRatios ?? {})

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={config.editLabel}
            className={classNames('fi-fo-file-upload-editor', {
                'fi-fo-file-upload-editor-circle-cropper':
                    props.hasCircleCropper,
                'fi-fo-file-upload-editor-crop-only':
                    !config.isExplicitlyEnabled,
            })}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.stopPropagation()
                    props.onCancel()
                }
            }}
        >
            <div
                aria-hidden="true"
                className="fi-fo-file-upload-editor-overlay"
                onClick={props.onCancel}
            />
            <div className="fi-fo-file-upload-editor-window">
                <div className="fi-fo-file-upload-editor-image-ctn">
                    {source &&
                        (props.engine === 'cropper' ? (
                            <CropperEngine
                                source={source}
                                editorProps={props}
                                initialRatio={initialRatio}
                                outputType={outputType}
                                outputName={outputName}
                                engine={engine}
                                onData={setFields}
                            />
                        ) : (
                            <UiSdkEngine
                                source={source}
                                editorProps={props}
                                initialRatio={initialRatio}
                                outputType={outputType}
                                outputName={outputName}
                                engine={engine}
                                onData={setFields}
                            />
                        ))}
                </div>

                <div className="fi-fo-file-upload-editor-control-panel">
                    {config.isExplicitlyEnabled && (
                        <div className="fi-fo-file-upload-editor-control-panel-main">
                            <div className="fi-fo-file-upload-editor-control-panel-group">
                                {config.fields.map((field) => (
                                    <label key={field.key}>
                                        <div className="fi-input-wrp">
                                            <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label">
                                                <span className="fi-input-wrp-label">
                                                    {field.label}
                                                </span>
                                            </div>
                                            <div className="fi-input-wrp-content-ctn">
                                                <FieldInput
                                                    value={fields[field.key]}
                                                    onCommit={(value) =>
                                                        engine.current?.setField(
                                                            field.key,
                                                            value,
                                                        )
                                                    }
                                                />
                                            </div>
                                            <div className="fi-input-wrp-suffix fi-input-wrp-suffix-has-label">
                                                <span className="fi-input-wrp-label">
                                                    {field.unit}
                                                </span>
                                            </div>
                                        </div>
                                    </label>
                                ))}
                            </div>

                            <div className="fi-fo-file-upload-editor-control-panel-group">
                                {config.actions.map((group, groupIndex) => (
                                    <div
                                        key={groupIndex}
                                        className="fi-btn-group"
                                    >
                                        {group.map((action) => (
                                            <Tooltip
                                                key={action.handler}
                                                content={action.label}
                                                render={
                                                    <button
                                                        type="button"
                                                        aria-label={
                                                            action.label
                                                        }
                                                        className="fi-btn"
                                                        onClick={(event) => {
                                                            event.preventDefault()
                                                            engine.current?.run(
                                                                action.handler,
                                                            )
                                                        }}
                                                    >
                                                        <Icon
                                                            icon={action.icon}
                                                        />
                                                    </button>
                                                }
                                            />
                                        ))}
                                    </div>
                                ))}
                            </div>

                            {ratios.length > 0 && (
                                <div className="fi-fo-file-upload-editor-control-panel-group">
                                    <div className="fi-fo-file-upload-editor-control-panel-group-title">
                                        {config.aspectRatiosLabel}
                                    </div>
                                    {chunk(ratios, 5).map(
                                        (ratiosChunk, chunkIndex) => (
                                            <div
                                                key={chunkIndex}
                                                className="fi-btn-group"
                                            >
                                                {ratiosChunk.map(
                                                    ([label, ratio]) => (
                                                        <Tooltip
                                                            key={label}
                                                            content={config.setAspectRatioLabel.replace(
                                                                ':ratio',
                                                                label,
                                                            )}
                                                            render={
                                                                <button
                                                                    type="button"
                                                                    className={classNames(
                                                                        'fi-btn',
                                                                        {
                                                                            'fi-active':
                                                                                currentRatio ===
                                                                                label,
                                                                        },
                                                                    )}
                                                                    onClick={(
                                                                        event,
                                                                    ) => {
                                                                        event.preventDefault()
                                                                        setCurrentRatio(
                                                                            label,
                                                                        )
                                                                        engine.current?.setAspectRatio(
                                                                            ratio ===
                                                                                'NaN'
                                                                                ? Number.NaN
                                                                                : Number(
                                                                                      ratio,
                                                                                  ),
                                                                        )
                                                                    }}
                                                                >
                                                                    {label}
                                                                </button>
                                                            }
                                                        />
                                                    ),
                                                )}
                                            </div>
                                        ),
                                    )}
                                </div>
                            )}

                            <div className="fi-fo-file-upload-editor-control-panel-reset-action-ctn">
                                <button
                                    type="button"
                                    className={config.resetClass}
                                    onClick={(event) => {
                                        event.preventDefault()
                                        engine.current?.reset()
                                    }}
                                >
                                    <span className="fi-link-label">
                                        {props.labels.reset}
                                    </span>
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="fi-fo-file-upload-editor-control-panel-footer">
                        {(config.isExplicitlyEnabled
                            ? ['cancel', 'save']
                            : ['save', 'cancel']
                        ).map((button) =>
                            button === 'save' ? (
                                <button
                                    key="save"
                                    type="button"
                                    className={config.saveClass}
                                    disabled={isSaving}
                                    onClick={(event) => {
                                        event.preventDefault()
                                        void save()
                                    }}
                                >
                                    {props.labels.save}
                                </button>
                            ) : (
                                <button
                                    key="cancel"
                                    type="button"
                                    className="fi-btn"
                                    onClick={(event) => {
                                        event.preventDefault()
                                        props.onCancel()
                                    }}
                                >
                                    {props.labels.cancel}
                                </button>
                            ),
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

function chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = []

    for (let index = 0; index < items.length; index += size) {
        chunks.push(items.slice(index, index + size))
    }

    return chunks
}

/** A control panel field, applied on Enter or blur, as Blade's inputs are. */
function FieldInput({
    value,
    onCommit,
}: {
    value: number | undefined
    onCommit: (value: number) => void
}) {
    const [draft, setDraft] = useState<string>(
        value === undefined ? '' : String(Math.round(value)),
    )

    useEffect(() => {
        setDraft(value === undefined ? '' : String(Math.round(value)))
    }, [value])

    const commit = () => {
        const number = Number.parseFloat(draft)

        if (!Number.isNaN(number)) {
            onCommit(number)
        }
    }

    return (
        <input
            type="text"
            className="fi-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault()
                    event.stopPropagation()
                    commit()
                }
            }}
        />
    )
}

type EngineProps = {
    source: string
    editorProps: ImageEditorProps
    initialRatio: number | undefined
    outputType: string
    outputName: string
    engine: React.MutableRefObject<Engine | null>
    onData: (data: Record<string, number>) => void
}

/**
 * Filament's Cropper.js editor (`initEditor()` and `saveEditor()` of the FilePond component), with Blade's
 * options. The control panel's actions run their Cropper.js call on it, as their Alpine click handlers do.
 */
function CropperEngine({
    source,
    editorProps,
    initialRatio,
    outputType,
    outputName,
    engine,
    onData,
}: EngineProps) {
    const image = useRef<HTMLImageElement>(null)

    useEffect(() => {
        if (!image.current) {
            return
        }

        const cropper = new Cropper(image.current, {
            aspectRatio: initialRatio ?? Number.NaN,
            autoCropArea: 1,
            center: true,
            cropBoxResizable: true,
            guides: true,
            highlight: true,
            responsive: true,
            toggleDragModeOnDblclick: true,
            viewMode: editorProps.mode as Cropper.ViewMode,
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

        engine.current = {
            run: (handler) => new Function('editor', handler)(cropper),
            setAspectRatio: (ratio) => cropper.setAspectRatio(ratio),
            setField: (key, value) =>
                key === 'rotate'
                    ? cropper.rotateTo(value)
                    : cropper.setData({
                          ...cropper.getData(true),
                          [key]: value,
                      }),
            reset: () => cropper.reset(),
            save: () =>
                new Promise((resolve) => {
                    let canvas = cropper.getCroppedCanvas({
                        fillColor: editorProps.emptyFillColor ?? 'transparent',
                        height: toNumber(editorProps.config.resizeHeight),
                        width: toNumber(editorProps.config.resizeWidth),
                        imageSmoothingEnabled: true,
                        imageSmoothingQuality: 'high',
                    })

                    if (editorProps.hasCircleCropper) {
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

        return () => {
            cropper.destroy()
            engine.current = null
        }
    }, [source])

    // Cropper.js drives this image; the editor dialog is labelled.
    return (
        <img
            ref={image}
            src={source}
            alt=""
            className="fi-fo-file-upload-editor-image"
        />
    )
}

/**
 * UI SDK's image cropper. Filament's options map as far as they can: the aspect ratio (the editor's viewport
 * ratio, the one the field opens the editor for, or a ratio button), the circle cropper (a round selection and a
 * round PNG), the avatar layout and Cropper's view modes 2 and 3 (`frame` mode: the image pans and zooms under a
 * fixed selection), the resize width and height, and the control panel's zoom, move, rotate and flip actions.
 * Cropper's drag modes have no counterpart (the selection is always moved by dragging it, the image in `frame`
 * mode), and rotation is in quarter turns.
 */
function UiSdkEngine({
    source,
    editorProps,
    initialRatio,
    outputType,
    outputName,
    engine,
    onData,
}: EngineProps) {
    const controller = useMemo(() => createImageCropperController(), [source])
    const [aspectRatio, setAspectRatio] = useState<number | undefined>(
        initialRatio,
    )
    const [key, setKey] = useState(0)
    const isFrame =
        editorProps.isAvatar ||
        editorProps.hasCircleCropper ||
        editorProps.mode >= 2
    const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

    const shift = (dx: number, dy: number) => {
        const crop = controller.getCrop()

        if (crop) {
            controller.setCrop({ ...crop, x: crop.x - dx, y: crop.y - dy })
        }
    }

    engine.current = {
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
        reset: () => {
            setAspectRatio(initialRatio)
            setKey((current) => current + 1)
        },
        save: async () => {
            const crop = controller.getCrop()

            if (!crop) {
                return null
            }

            const file = await cropImage(source, crop, {
                type: outputType as 'image/png',
                width: toNumber(editorProps.config.resizeWidth),
                height: toNumber(editorProps.config.resizeHeight),
                shape: editorProps.hasCircleCropper ? 'circle' : undefined,
                name: outputName,
            })

            return new File([file], outputName, {
                type: file.type || outputType,
                lastModified: Date.now(),
            })
        },
    }

    const content: ReactNode = (
        <ImageCropperViewport className="fi-fo-file-upload-editor-cropper-viewport">
            <ImageCropperImage
                alt=""
                className="fi-fo-file-upload-editor-cropper-image"
            />
            <ImageCropperSelection className="fi-fo-file-upload-editor-cropper-selection">
                <ImageCropperGrid className="fi-fo-file-upload-editor-cropper-grid" />
            </ImageCropperSelection>
            {!isFrame &&
                handles.map((position) => (
                    <ImageCropperHandle
                        key={position}
                        position={position}
                        className="fi-fo-file-upload-editor-cropper-handle"
                    />
                ))}
        </ImageCropperViewport>
    )

    return (
        <ImageCropper
            key={key}
            aria-label={editorProps.config.editLabel}
            src={source}
            controller={controller}
            mode={isFrame ? 'frame' : 'box'}
            shape={
                editorProps.hasCircleCropper || editorProps.isAvatar
                    ? 'circle'
                    : 'rectangle'
            }
            aspectRatio={
                editorProps.hasCircleCropper || editorProps.isAvatar
                    ? (aspectRatio ?? 1)
                    : aspectRatio
            }
            maxZoom={8}
            className="fi-fo-file-upload-editor-cropper"
            onCropChange={(crop: Required<ImageCrop>) =>
                onData({
                    x: crop.x,
                    y: crop.y,
                    width: crop.width,
                    height: crop.height,
                    rotate: crop.rotation,
                })
            }
        >
            {content}
        </ImageCropper>
    )
}
