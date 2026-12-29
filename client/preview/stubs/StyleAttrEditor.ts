// The real one is an editor, which needs a browser. The preview never shows a `style` row, so an empty component stands in.
import { defineComponent } from 'vue'

export default defineComponent({ name: 'StyleAttrEditor', render: () => null })
