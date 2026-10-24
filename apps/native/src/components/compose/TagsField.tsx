import { TextInput, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { useTheme } from '@/theme/theme'
import { Chip } from '@/components/compose/Chip'

/** `#` row of tag chips. A comma, return or leaving the field turns the draft into a chip. */
export function TagsField({
  tags,
  onChangeTags,
  draft,
  onChangeDraft,
}: {
  tags: string[]
  onChangeTags: (tags: string[]) => void
  draft: string
  onChangeDraft: (draft: string) => void
}) {
  const { colors } = useTheme()

  function add(raw: string[]) {
    const next = [...tags]
    for (const item of raw) {
      const tag = item.trim()
      if (tag && !next.includes(tag)) next.push(tag)
    }
    if (next.length !== tags.length) onChangeTags(next)
  }

  function onText(text: string) {
    if (/[,\n]/.test(text)) {
      const parts = text.split(/[,\n]/)
      add(parts.slice(0, -1))
      onChangeDraft(parts[parts.length - 1] ?? '')
    } else {
      onChangeDraft(text)
    }
  }

  function commitDraft() {
    if (!draft.trim()) return
    add([draft])
    onChangeDraft('')
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 20, paddingVertical: 6 }}>
      <SymbolView name="number" size={15} tintColor={colors.mutedForeground} style={{ marginTop: 14.5 }} />
      <View style={{ flex: 1, minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
        {tags.map((tag) => (
          <Chip key={tag} label={tag} onRemove={() => onChangeTags(tags.filter((item) => item !== tag))} />
        ))}
        <TextInput
          value={draft}
          onChangeText={onText}
          onSubmitEditing={commitDraft}
          onBlur={commitDraft}
          onKeyPress={(event) => {
            if (event.nativeEvent.key === 'Backspace' && !draft && tags.length) onChangeTags(tags.slice(0, -1))
          }}
          submitBehavior="submit"
          returnKeyType="done"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Tags"
          placeholder={tags.length ? 'Add another' : 'Add tags'}
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.foreground}
          style={{ flexGrow: 1, minWidth: 110, minHeight: 28, fontSize: 16, color: colors.foreground, paddingVertical: 0 }}
        />
      </View>
    </View>
  )
}
