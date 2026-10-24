import { useCallback } from 'react'
import { Alert } from 'react-native'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useEntries } from '@/state/entries'

type Result = 'deleted' | 'tombstoned'

/** The web `useEntryDeletion`: confirm with the same wording, then delete. Resolves null if cancelled or failed. */
export function useEntryDeletion() {
  const { deleteEntry } = useEntries()
  return useCallback(
    (entry: EntryView, hasReplies: boolean) =>
      new Promise<Result | null>((resolve) => {
        Alert.alert(
          'Delete this entry?',
          hasReplies ? 'Its replies stay in the thread, and it will show as deleted.' : 'This cannot be undone.',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                deleteEntry(entry.id)
                  .then((res) => resolve(res.result))
                  .catch((e: unknown) => {
                    Alert.alert('Could not delete entry', e instanceof Error ? e.message : undefined)
                    resolve(null)
                  })
              },
            },
          ],
          { onDismiss: () => resolve(null) },
        )
      }),
    [deleteEntry],
  )
}
