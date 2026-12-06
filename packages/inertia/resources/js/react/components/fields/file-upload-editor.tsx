// The image editor of the file upload field, loaded on demand: Filament's editor markup (`fi-fo-file-upload-editor`)
// around either Filament's Cropper.js editor (the FilePond interface, as Blade has it) or UI SDK's image cropper (the
// default interface).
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
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
    aspectRatioValue,
    chunk,
    createCropperEngine,
    createUiSdkEngine,
    cropFields,
    imageEditorSetup,
    type ImageEditorConfig,
    type ImageEditorEngine as Engine,
    type ImageEditorOptions,
} from '../../../core/image-editor.ts'
import { classNames } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'

export {
    canOpenImageEditor,
    editedFileName,
    hasAspectRatio,
} from '../../../core/image-editor.ts'
export type { ImageEditorConfig }

export type ImageEditorProps = ImageEditorOptions & {
    engine: 'cropper' | 'ui-sdk'
    labels: { save: string; cancel: string; reset: string }
    onSave: (file: File) => void
    onCancel: () => void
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

    const { initialRatio, ratios } = imageEditorSetup(props)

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
                                engine={engine}
                                onData={setFields}
                            />
                        ) : (
                            <UiSdkEngine
                                source={source}
                                editorProps={props}
                                initialRatio={initialRatio}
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
                                                                            aspectRatioValue(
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
    engine: React.MutableRefObject<Engine | null>
    onData: (data: Record<string, number>) => void
}

/**
 * Filament's Cropper.js editor (`initEditor()` and `saveEditor()` of the FilePond component), with Blade's
 * options. The control panel's actions run their Cropper.js call on it, as their Alpine click handlers do.
 */
function CropperEngine({ source, editorProps, engine, onData }: EngineProps) {
    const image = useRef<HTMLImageElement>(null)

    useEffect(() => {
        if (!image.current) {
            return
        }

        const cropper = createCropperEngine(image.current, editorProps, onData)
        engine.current = cropper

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
    engine,
    onData,
}: EngineProps) {
    const controller = useMemo(() => createImageCropperController(), [source])
    const [aspectRatio, setAspectRatio] = useState<number | undefined>(
        initialRatio,
    )
    const [key, setKey] = useState(0)
    const { isFrame, isRound } = imageEditorSetup(editorProps)
    const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

    engine.current = createUiSdkEngine(controller, source, editorProps, {
        setAspectRatio,
        reset: () => {
            setAspectRatio(initialRatio)
            setKey((current) => current + 1)
        },
    })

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
            shape={isRound ? 'circle' : 'rectangle'}
            aspectRatio={isRound ? (aspectRatio ?? 1) : aspectRatio}
            maxZoom={8}
            className="fi-fo-file-upload-editor-cropper"
            onCropChange={(crop: Required<ImageCrop>) =>
                onData(cropFields(crop))
            }
        >
            {content}
        </ImageCropper>
    )
}
