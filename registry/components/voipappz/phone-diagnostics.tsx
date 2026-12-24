import * as React from "react"
import { checkMicrophone, useVoipPhone, type MicrophoneCheck, type PhoneDiagnosticsReport } from "@voipappz/phone"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const SAMPLE_INTERVAL_MS = 2000
const MIC_MESSAGES: Record<MicrophoneCheck | "checking", string> = {
  checking: "Checking microphone…",
  available: "Microphone can capture audio.",
  "permission-denied": "Microphone permission was blocked.",
  unavailable: "Microphone capture is unavailable.",
  failed: "Microphone check failed.",
}

type Row = [label: string, value: string | number | null | undefined]

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums" dir="ltr">
            {value ?? "—"}
          </dd>
        </React.Fragment>
      ))}
    </dl>
  )
}

function downloadReport(report: object) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }))
  const link = document.createElement("a")
  link.href = url
  link.download = "voipappz-phone-diagnostics.json"
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const yesNo = (value: boolean | null | undefined) => (value == null ? null : value ? "Yes" : "No")
const withUnit = (value: number | null, unit: string) => (value == null ? null : `${value}${unit}`)

/**
 * Connection states, live audio statistics, a microphone check and a report to download for support.
 * The report holds no phone numbers, tokens, credentials or network addresses. Samples only while open.
 * `alwaysOpen` shows the panel without its toggle button, for a place that is already a panel.
 */
export function PhoneDiagnostics({ className, alwaysOpen }: { className?: string; alwaysOpen?: boolean }) {
  const { call, getDiagnostics } = useVoipPhone()
  const panelId = React.useId()
  const [toggled, setOpen] = React.useState(false)
  const open = alwaysOpen || toggled
  const [report, setReport] = React.useState<PhoneDiagnosticsReport | null>(null)
  const [unavailable, setUnavailable] = React.useState(false)
  const [mic, setMic] = React.useState<MicrophoneCheck | "checking" | null>(null)
  const onCall = Boolean(call && call.state !== "ended")

  React.useEffect(() => {
    if (!open) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function sample() {
      try {
        const next = await getDiagnostics()
        if (!stopped) { setReport(next); setUnavailable(false) }
      } catch {
        if (!stopped) { setReport(null); setUnavailable(true) }
      }
      if (!stopped) timer = setTimeout(sample, SAMPLE_INTERVAL_MS)
    }
    void sample()
    return () => { stopped = true; clearTimeout(timer) }
  }, [getDiagnostics, open])

  return (
    <div className={cn("grid gap-2", className)}>
      {!alwaysOpen && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          Diagnostics
        </Button>
      )}
      <section id={panelId} aria-label="Diagnostics" hidden={!open} className="grid gap-3">
        {unavailable && (
          <p role="alert" className="text-sm text-destructive">
            Diagnostics are unavailable.
          </p>
        )}
        {report && (
          <>
            <Rows
              rows={[
                ["Phone token", report.tokenState],
                ["Browser network", yesNo(report.networkAvailable)],
                ["Secure page", yesNo(report.secureContext)],
                ["WebRTC supported", yesNo(report.webRtcAvailable)],
                ["Microphone API", yesNo(report.microphoneApiAvailable)],
                ["SIP WebSocket", report.transportState],
                ["SIP.js registration", report.registererState],
                ["Initial REGISTER response", report.initialRegisterResponseCode],
              ]}
            />
            {report.media ? (
              <Rows
                rows={[
                  ["Media connection", report.media.peerState],
                  ["ICE connection", report.media.iceState],
                  ["Audio packets sent", report.media.packetsSent],
                  ["Audio packets received", report.media.packetsReceived],
                  ["Inbound packet loss", withUnit(report.media.packetLossPercent, "%")],
                  ["Inbound jitter", withUnit(report.media.jitterMs, " ms")],
                  ["Round-trip time", withUnit(report.media.roundTripMs, " ms")],
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Start a call to see media statistics.</p>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={onCall || mic === "checking"}
            onClick={async () => {
              setMic("checking")
              setMic(await checkMicrophone())
            }}
          >
            Check microphone
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!report}
            onClick={() => downloadReport({ ...report, microphoneCheck: mic })}
          >
            Download report
          </Button>
        </div>
        {mic && (
          <p role="status" className="text-sm">
            {MIC_MESSAGES[mic]}
          </p>
        )}
      </section>
    </div>
  )
}
