import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useTheme } from '@/theme/theme'
import { ComposeForm } from '@/components/ComposeForm'
import { composeMaxWidth } from '@/theme/colors'

/** The web `ReplyComposeLayer`: the composer rises over a scrim so you stay where you were. */
export function ReplySheet({
  entry,
  onClose,
  onSaved,
}: {
  entry: EntryView | null
  onClose: () => void
  onSaved: (id: string) => void
}) {
  const insets = useSafeAreaInsets()
  const { scheme } = useTheme()
  return (
    <Modal visible={Boolean(entry)} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {entry ? (
        <>
          <Animated.View entering={FadeIn.duration(280)} style={StyleSheet.absoluteFill}>
            <Pressable
              accessibilityLabel="Close reply"
              onPress={onClose}
              style={{ flex: 1, backgroundColor: scheme === 'dark' ? 'rgba(0, 0, 0, 0.7)' : 'rgba(0, 0, 0, 0.45)' }}
            />
          </Animated.View>
          <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Animated.View
              entering={SlideInDown.duration(420)}
              pointerEvents="box-none"
              style={{
                paddingTop: insets.top + 16,
                paddingLeft: insets.left + 12,
                paddingRight: insets.right + 12,
                paddingBottom: Math.max(12, insets.bottom),
                maxHeight: '100%',
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                bounces={false}
                style={{ flexGrow: 0, overflow: 'visible' }}
              >
                <View style={{ width: '100%', maxWidth: composeMaxWidth, alignSelf: 'center' }}>
                  <ComposeForm parent={entry} sheet onClearParent={onClose} onSaved={onSaved} />
                </View>
              </ScrollView>
            </Animated.View>
          </KeyboardAvoidingView>
        </>
      ) : null}
    </Modal>
  )
}
