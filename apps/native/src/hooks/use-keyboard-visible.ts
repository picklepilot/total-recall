import { useEffect, useState } from 'react'
import { Keyboard } from 'react-native'

/** True while the software keyboard is on screen (or animating in). */
export function useKeyboardVisible() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const show = () => setVisible(true)
    const hide = () => setVisible(false)
    // will* is the animated signal; did* covers a WKWebView keyboard that skips it.
    const subs = [
      Keyboard.addListener('keyboardWillShow', show),
      Keyboard.addListener('keyboardDidShow', show),
      Keyboard.addListener('keyboardWillHide', hide),
      Keyboard.addListener('keyboardDidHide', hide),
    ]
    return () => {
      for (const sub of subs) sub.remove()
    }
  }, [])
  return visible
}
