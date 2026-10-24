import { ActionSheetIOS, Pressable, Text, TextInput, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { DatePicker, Host } from '@expo/ui/swift-ui'
import { datePickerStyle, labelsHidden } from '@expo/ui/swift-ui/modifiers'
import { THING_FIELD_TYPES, newThingFieldId, type ThingField, type ThingFieldType } from '@total-recall/domain/thingKinds'
import { parseThingDate } from '@total-recall/domain/thingDate'
import { useTheme } from '@/theme/theme'

const TYPE_LABELS: Record<ThingFieldType, string> = { text: 'Text', number: 'Number', date: 'Date', url: 'Link' }

function toIso(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The web `ThingFieldList`: a card of label / type / value rows, and Add field below. */
export function ThingFieldList({ fields, onChange }: { fields: ThingField[]; onChange: (fields: ThingField[]) => void }) {
  const { colors } = useTheme()

  function patch(id: string, partial: Partial<ThingField>) {
    onChange(fields.map((field) => (field.id === id ? { ...field, ...partial } : field)))
  }

  function chooseType(field: ThingField) {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: field.label ? `${field.label} type` : 'Field type',
        options: [...THING_FIELD_TYPES.map((type) => TYPE_LABELS[type]), 'Cancel'],
        cancelButtonIndex: THING_FIELD_TYPES.length,
      },
      (index) => {
        const type = THING_FIELD_TYPES[index]
        if (type && type !== field.type) patch(field.id, { type })
      },
    )
  }

  return (
    <View>
      {fields.length ? (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.surface, overflow: 'hidden' }}>
          {fields.map((field, index) => (
            <View
              key={field.id}
              style={{ paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: colors.divider }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  value={field.label}
                  onChangeText={(label) => patch(field.id, { label })}
                  placeholder="Label"
                  placeholderTextColor={colors.mutedForeground}
                  selectionColor={colors.foreground}
                  autoCapitalize="words"
                  accessibilityLabel="Field label"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    color: colors.mutedForeground,
                    fontSize: 12,
                    fontWeight: '500',
                    letterSpacing: field.label ? 0.6 : 0,
                    textTransform: field.label ? 'uppercase' : 'none',
                    paddingVertical: 2,
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Type for ${field.label || 'field'}: ${TYPE_LABELS[field.type]}`}
                  onPress={() => chooseType(field)}
                  hitSlop={4}
                  style={({ pressed }) => ({
                    height: 28,
                    paddingHorizontal: 8,
                    borderRadius: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 3,
                    backgroundColor: pressed ? colors.pillOn : 'transparent',
                  })}
                >
                  <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{TYPE_LABELS[field.type]}</Text>
                  <SymbolView name="chevron.up.chevron.down" size={9} tintColor={colors.mutedForeground} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${field.label || 'field'}`}
                  onPress={() => onChange(fields.filter((item) => item.id !== field.id))}
                  hitSlop={4}
                  style={({ pressed }) => ({
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: pressed ? colors.pillOn : 'transparent',
                  })}
                >
                  <SymbolView name="xmark" size={11} weight="medium" tintColor={colors.mutedForeground} />
                </Pressable>
              </View>
              {field.type === 'date' ? (
                <DateValue value={field.value} label={field.label} onChange={(value) => patch(field.id, { value })} />
              ) : (
                <TextInput
                  value={field.value}
                  onChangeText={(value) => patch(field.id, { value })}
                  placeholder={field.label || 'Value'}
                  placeholderTextColor={colors.mutedForeground}
                  selectionColor={colors.foreground}
                  keyboardType={field.type === 'number' ? 'decimal-pad' : field.type === 'url' ? 'url' : 'default'}
                  autoCapitalize={field.type === 'url' ? 'none' : 'sentences'}
                  autoCorrect={field.type === 'text'}
                  accessibilityLabel={field.label || 'Value'}
                  style={{ color: colors.foreground, fontSize: 15, marginTop: 4, paddingVertical: 2 }}
                />
              )}
            </View>
          ))}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => onChange([...fields, { id: newThingFieldId(), label: '', type: 'text', value: '' }])}
        style={({ pressed }) => ({
          marginTop: 12,
          marginLeft: -4,
          height: 36,
          paddingHorizontal: 12,
          borderRadius: 18,
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: pressed ? colors.pillOn : 'transparent',
        })}
      >
        <SymbolView name="plus" size={14} tintColor={colors.mutedForeground} />
        <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>Add field</Text>
      </Pressable>
    </View>
  )
}

/** The web `ThingDateField`, using the system date picker. Values stay `YYYY-MM-DD`. */
function DateValue({ value, label, onChange }: { value: string; label: string; onChange: (value: string) => void }) {
  const { colors, scheme } = useTheme()
  const parsed = parseThingDate(value)
  const fieldName = label || 'date'
  if (!parsed) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Choose ${fieldName}`}
        onPress={() => onChange(toIso(new Date()))}
        style={({ pressed }) => ({
          minHeight: 40,
          marginTop: 2,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text style={{ flex: 1, color: value.trim() ? colors.foreground : colors.mutedForeground, fontSize: 15 }}>
          {value.trim() || 'Choose a date'}
        </Text>
        <SymbolView name="calendar" size={15} tintColor={colors.mutedForeground} />
      </Pressable>
    )
  }
  return (
    <View style={{ minHeight: 40, marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Host matchContents colorScheme={scheme}>
          <DatePicker
            selection={new Date(parsed.year, parsed.month - 1, parsed.day)}
            displayedComponents={['date']}
            onDateChange={(date) => onChange(toIso(date))}
            modifiers={[labelsHidden(), datePickerStyle('compact')]}
          />
        </Host>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Clear ${fieldName}`}
        onPress={() => onChange('')}
        hitSlop={6}
        style={({ pressed }) => ({
          width: 32,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: pressed ? colors.pillOn : 'transparent',
        })}
      >
        <SymbolView name="xmark" size={11} weight="medium" tintColor={colors.mutedForeground} />
      </Pressable>
    </View>
  )
}
