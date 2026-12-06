import Checkbox from './Checkbox.vue'
import CodeEditor from './editors/CodeEditor.vue'
import MarkdownEditor from './editors/MarkdownEditor.vue'
import RichEditor from './editors/RichEditor.vue'
import ColorPicker from './ColorPicker.vue'
import CheckboxList from './CheckboxList.vue'
import DateTimePicker from './DateTimePicker.vue'
import FileUpload from './upload/FileUpload.vue'
import Hidden from './Hidden.vue'
import Items from './Items.vue'
import KeyValue from './KeyValue.vue'
import ModalTableSelect from './ModalTableSelect.vue'
import OneTimeCodeInput from './OneTimeCodeInput.vue'
import Radio from './Radio.vue'
import Select from './Select.vue'
import Slider from './Slider.vue'
import TableSelect from './TableSelect.vue'
import TagsInput from './TagsInput.vue'
import TextInput from './TextInput.vue'
import Textarea from './Textarea.vue'
import Toggle from './Toggle.vue'
import ToggleButtons from './ToggleButtons.vue'

export const fieldComponents = {
    'filament-forms::components.builder': Items,
    'filament-forms::components.checkbox': Checkbox,
    'filament-forms::components.checkbox-list': CheckboxList,
    'filament-forms::components.code-editor': CodeEditor,
    'filament-forms::components.color-picker': ColorPicker,
    'filament-forms::components.date-time-picker': DateTimePicker,
    'filament-forms::components.file-upload': FileUpload,
    'filament-forms::components.hidden': Hidden,
    'filament-forms::components.key-value': KeyValue,
    'filament-forms::components.markdown-editor': MarkdownEditor,
    'filament-forms::components.modal-table-select': ModalTableSelect,
    'filament-forms::components.one-time-code-input': OneTimeCodeInput,
    'filament-forms::components.radio': Radio,
    'filament-forms::components.repeater.index': Items,
    'filament-forms::components.repeater.simple': Items,
    'filament-forms::components.repeater.table': Items,
    'filament-forms::components.rich-editor': RichEditor,
    'filament-forms::components.select': Select,
    'filament-forms::components.slider': Slider,
    'filament-forms::components.table-select': TableSelect,
    'filament-forms::components.tags-input': TagsInput,
    'filament-forms::components.text-input': TextInput,
    'filament-forms::components.textarea': Textarea,
    'filament-forms::components.toggle': Toggle,
    'filament-forms::components.toggle-buttons.grouped': ToggleButtons,
    'filament-forms::components.toggle-buttons.index': ToggleButtons,
}
