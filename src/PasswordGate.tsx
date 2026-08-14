// ─── Password gate ──────────────────────────────────────────────────────────────
// A soft gate in front of the public GitHub Pages link — deters casual visitors
// from stumbling onto an unfinished client-facing prototype, nothing more. This
// is client-side only: the password ships in the bundle, so anyone who opens
// devtools can read it or just skip the check entirely. It is not real access
// control and shouldn't be relied on for anything sensitive.
//
// Unlocking is remembered in sessionStorage rather than localStorage — it should
// survive navigating around the prototype, but a fresh visit (new tab, browser
// restart) asks again rather than staying open forever on a shared machine.

import { useState } from 'react'
import { Button, TextInput } from '@rdc-npm/rdc-ui-v4'
import { LogoRealtorProDefault } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { vstack } from 'styled-system/patterns'

const PASSWORD = 'rdc'
const SESSION_KEY = 'prototype-unlocked'

function isUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === 'true'
  } catch {
    // Private browsing / storage disabled — fail open rather than lock out
    // someone with the right password just because storage isn't available.
    return false
  }
}

export function PasswordGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(isUnlocked)
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  if (unlocked) return <>{children}</>

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (value.trim().toLowerCase() === PASSWORD) {
      try {
        sessionStorage.setItem(SESSION_KEY, 'true')
      } catch {
        // Ignored — see isUnlocked's fail-open reasoning above.
      }
      setUnlocked(true)
      return
    }
    setError(true)
  }

  return (
    <div
      className={css({
        minH: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bg: 'bg.alternate',
        px: '500',
      })}
    >
      <form
        onSubmit={submit}
        className={css({
          width: '100%',
          maxW: '360px',
          bg: 'bg.base',
          borderRadius: '300',
          borderWidth: '100',
          borderStyle: 'solid',
          borderColor: 'border.base',
          p: '700',
        })}
      >
        <div className={vstack({ alignItems: 'stretch', gap: '600' })}>
          <LogoRealtorProDefault className={css({ h: '24px', w: 'auto' })} />
          <div className={vstack({ alignItems: 'stretch', gap: '100' })}>
            <h1 className={css({ textStyle: 'headingSm', color: 'text.base' })}>
              This prototype is password-protected
            </h1>
            <p className={css({ textStyle: 'bodySm', color: 'text.alternate' })}>
              Enter the password to continue.
            </p>
          </div>
          <TextInput
            id="prototype-password"
            type="password"
            label="Password"
            value={value}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setValue(e.target.value)
              setError(false)
            }}
            error={error}
            errorText="That password isn't right."
            autoFocus
          />
          <Button type="submit" styleType="Primary" size="lg">
            Continue
          </Button>
        </div>
      </form>
    </div>
  )
}
