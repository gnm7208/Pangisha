import { Download, FolderOpen, Smartphone } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Button, secondary } from '../components/Button'
import { ConfirmButton } from '../components/ConfirmButton'
import { Field, Select } from '../components/Field'
import { Pills } from '../components/Pills'
import { changeBook, useBook } from '../hooks/useBook'
import { useTitle } from '../hooks/useTitle'
import { emptyBook } from '../lib/book'
import { dayKey } from '../lib/dates'
import { createBackup, downloadFile, readBackup, type Backup } from '../lib/files'
import { install, useInstallState } from '../lib/install'
import { useOffline } from '../lib/offline'
import { changeSettings, defaultSettings, settingsStore, useSettings } from '../lib/settings'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line py-7">
    <h2 className="text-2xl font-bold">{title}</h2>
    <div className="mt-4 space-y-6">{children}</div>
  </section>
)

export function SettingsPage() {
  useTitle('Settings')
  const book = useBook()
  const settings = useSettings()
  const offline = useOffline()
  const installState = useInstallState()
  const file = useRef<HTMLInputElement>(null)
  const replace = useRef<HTMLDialogElement>(null)
  const [backup, setBackup] = useState<Backup>()
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()
  const empty = book.units.length === 0

  function restore(chosen: Backup) {
    changeBook(() => chosen.book)
    settingsStore.update(() => chosen.settings)
    setMessage({ ok: true, text: 'The backup is open. This is now your rent book.' })
  }

  async function openFile(chosen: File) {
    const found = readBackup(await chosen.text())
    if (!found) setMessage({ ok: false, text: 'That is not a Pangisha backup.' })
    else if (empty) restore(found)
    else {
      setBackup(found)
      replace.current?.showModal()
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 pt-7 pb-14">
      <h1 className="mb-6 text-4xl font-extrabold">Settings</h1>

      <Section title="Rent">
        <Select label="Rent is due by day" hint="After this day of the month, unpaid rent shows as late." value={settings.dueDay} onChange={(event) => changeSettings({ dueDay: Number(event.target.value) })}>
          {Array.from({ length: 28 }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
        </Select>
        <Field label="How tenants pay you" hint="Added to reminders. Such as: Paybill 123456, account B4." maxLength={120} value={settings.payTo} onChange={(event) => changeSettings({ payTo: event.target.value })} autoComplete="off" />
        <Pills legend="Write reminders and receipts in" name="language" value={settings.language} options={[{ value: 'en', label: 'English' }, { value: 'sw', label: 'Kiswahili' }]} onChange={(language) => changeSettings({ language })} />
      </Section>

      <Section title="Backup">
        <p className="text-muted">
          Your book is only on this device. Save a backup now and then, and keep it somewhere else. It holds your tenants’ names and
          numbers, so keep it private.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              const now = new Date()
              downloadFile(`pangisha-backup-${dayKey(now)}.json`, createBackup({ book, settings }, now), 'application/json')
              setMessage({ ok: true, text: 'Backup saved to your downloads.' })
            }}
          >
            <Download aria-hidden className="size-5" /> Save a backup
          </Button>
          <button type="button" onClick={() => file.current?.click()} className={secondary}>
            <FolderOpen aria-hidden className="size-5" /> Open a backup
          </button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            aria-label="Choose a backup file"
            hidden
            onChange={(event) => {
              const chosen = event.target.files?.[0]
              event.target.value = ''
              if (chosen) void openFile(chosen)
            }}
          />
        </div>
        {message && (
          <p role={message.ok ? 'status' : 'alert'} className={`rounded-xl px-4 py-3 font-medium ${message.ok ? 'bg-good-bg text-good' : 'bg-bad-bg text-bad'}`}>{message.text}</p>
        )}
        <dialog ref={replace} aria-labelledby="replace-title" className="m-auto w-[min(26rem,calc(100vw-2.5rem))] rounded-3xl bg-surface p-6 text-ink backdrop:bg-black/50">
          <h2 id="replace-title" className="text-2xl font-bold">Replace your rent book?</h2>
          <p className="mt-2 text-muted">
            The backup has {backup?.book.units.length} houses and {backup?.book.payments.length} payments. What is on this device now, with{' '}
            {book.units.length} houses and {book.payments.length} payments, will be replaced.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => replace.current?.close()} className="flex-auto">Keep mine</Button>
            <button
              type="button"
              className={`${secondary} flex-auto text-bad`}
              onClick={() => {
                replace.current?.close()
                if (backup) restore(backup)
              }}
            >
              Replace it
            </button>
          </div>
        </dialog>
      </Section>

      <Section title="App">
        <Pills
          legend="Look"
          name="look"
          value={settings.look}
          options={[{ value: 'classic', label: 'Classic' }, { value: 'blueprint', label: 'Blueprint' }]}
          onChange={(look) => changeSettings({ look })}
        />
        <Pills
          legend="Colours"
          name="theme"
          value={settings.theme}
          options={[{ value: 'system', label: 'Same as my device' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
          onChange={(theme) => changeSettings({ theme })}
        />
        <div>
          <h3 className="text-lg font-semibold">Install</h3>
          <p className="text-muted">
            {
              {
                installed: 'Pangisha is installed on this device.',
                ready: 'Add Pangisha to your apps, so it opens like any other.',
                ios: 'In Safari, press Share, then Add to Home Screen.',
                manual: 'Open your browser menu and look for Install or Add to Home screen.',
              }[installState]
            }
          </p>
          {installState === 'ready' && (
            <button type="button" onClick={() => void install()} className={`${secondary} mt-3`}>
              <Smartphone aria-hidden className="size-5" /> Install Pangisha
            </button>
          )}
        </div>
        <p className="text-muted">
          {offline === 'ready' || offline === 'updated' ? 'Ready to use without internet.' : offline === 'preparing' ? 'Getting ready to work without internet.' : 'Working without internet is not available in this browser.'}{' '}
          Version {__APP_VERSION__}.
        </p>
      </Section>

      <Section title="Delete">
        <p className="text-muted">This clears every house, tenant and payment from this device. Backups you saved are not touched.</p>
        <ConfirmButton
          label="Delete everything"
          title="Delete the whole rent book?"
          text={`${book.units.length} houses and ${book.payments.length} payments will be deleted. This cannot be undone.`}
          confirm="Delete everything"
          onConfirm={() => {
            changeBook(() => emptyBook)
            settingsStore.update(() => defaultSettings)
            setMessage(undefined)
          }}
        />
      </Section>
    </main>
  )
}
