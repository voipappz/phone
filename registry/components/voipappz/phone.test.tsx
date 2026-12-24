import type { ReactNode } from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import { VoipPhoneProvider } from "@voipappz/phone"

import { CallButton } from "./call-button"
import { Phone } from "./phone"
import { PhoneCalls } from "./phone-calls"
import { PhonePresence } from "./phone-presence"

// A registered SIP engine: these tests are about the components reaching it.
const engine = vi.hoisted(() => ({ value: null as any }))
vi.mock("../../../src/sip/useSipPhone.js", () => ({ useSipPhone: () => engine.value }))
vi.mock("../../../src/sip/useCallAlerts.js", () => ({ useCallAlerts: () => {} }))

const call = (overrides = {}) => ({ id: "c1", direction: "inbound", remote: "305", state: "ringing", ...overrides })
const mount = (ui: ReactNode) =>
  render(
    <VoipPhoneProvider getPhoneToken={vi.fn()} autoConnect={false}>
      {ui}
    </VoipPhoneProvider>,
  )

beforeEach(() => {
  engine.value = {
    status: "registered", call: null, muted: false, held: false, doNotDisturb: false, lastError: null, logs: [],
    register: vi.fn(async () => {}), unregister: vi.fn(async () => {}),
    dial: vi.fn(async () => {}), answer: vi.fn(async () => {}), hangup: vi.fn(async () => {}),
    transfer: null, consult: null, clearLogs: vi.fn(),
    startAttendedTransfer: vi.fn(async () => {}), completeAttendedTransfer: vi.fn(async () => {}), cancelAttendedTransfer: vi.fn(async () => {}),
    sendDtmf: vi.fn(), setMuted: vi.fn(), setDoNotDisturb: vi.fn(), setHeld: vi.fn(async () => {}), transferBlind: vi.fn(async () => {}),
  }
})

it("dials from the call button and from the dialpad", () => {
  mount(<><CallButton number="200" /><Phone /></>)
  fireEvent.click(screen.getByRole("button", { name: "200" }))
  expect(engine.value.dial).toHaveBeenCalledWith("200")

  fireEvent.click(screen.getByRole("button", { name: "7" }))
  fireEvent.click(screen.getByRole("button", { name: "Star" }))
  fireEvent.click(screen.getByRole("button", { name: "Call" }))
  expect(engine.value.dial).toHaveBeenLastCalledWith("7*")
})

it("offers Answer and Decline only while an incoming call rings", () => {
  engine.value.call = call()
  mount(<Phone />)
  expect(screen.getByRole("alert")).toHaveTextContent("Incoming call305")
  expect(screen.queryByRole("button", { name: "Hang up" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Answer" }))
  expect(engine.value.answer).toHaveBeenCalledOnce()
})

it("sends keypad tones and shows controls on a connected call", () => {
  engine.value.call = call({ direction: "outbound", state: "active", connectedAt: Date.now() })
  mount(<><CallButton number="200" /><Phone /></>)
  expect(screen.getByRole("button", { name: "200" })).toBeDisabled()
  expect(screen.queryByRole("button", { name: "Call" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "5" }))
  expect(engine.value.sendDtmf).toHaveBeenCalledWith("5")
  fireEvent.click(screen.getByRole("button", { name: "Mute" }))
  expect(engine.value.setMuted).toHaveBeenCalledWith(true)
  fireEvent.click(screen.getByRole("button", { name: "Hang up" }))
  expect(engine.value.hangup).toHaveBeenCalledOnce()
})

it("allows a new call as soon as the last one has ended", () => {
  engine.value.call = call({ direction: "outbound", state: "ended" })
  mount(<><CallButton number="200" /><Phone /></>)
  expect(screen.getByRole("button", { name: "200" })).toBeEnabled()
  expect(screen.getByText("Call ended")).toBeInTheDocument()
})

it("shows the host's status and recent calls, and calls back", () => {
  const onChange = vi.fn()
  mount(
    <Phone
      presence={<PhonePresence statuses={{ available: "Available", on_break: "On break" }} value="available" onChange={onChange} />}
      calls={<PhoneCalls calls={[{ id: "1", direction: "inbound", remote: "300", name: "Dana" }]} />}
    />,
  )
  const status = screen.getByRole("combobox", { name: "Your status" })
  fireEvent.change(status, { target: { value: "on_break" } })
  expect(onChange).toHaveBeenCalledWith("on_break")
  fireEvent.change(status, { target: { value: "dnd" } })
  expect(engine.value.setDoNotDisturb).toHaveBeenLastCalledWith(true)
  expect(onChange).toHaveBeenCalledOnce() // do not disturb is the phone's own, not the host's

  fireEvent.click(screen.getByRole("button", { name: "Calls" }))
  fireEvent.click(screen.getByRole("button", { name: "Call Dana" }))
  expect(engine.value.dial).toHaveBeenCalledWith("300")
})

it("never submits a form it sits in", () => {
  const onSubmit = vi.fn((event) => event.preventDefault())
  mount(<form onSubmit={onSubmit}><CallButton number="200" /><Phone /></form>)
  fireEvent.click(screen.getByRole("button", { name: "200" }))
  const number = screen.getByRole("textbox", { name: "Number or extension" })
  fireEvent.change(number, { target: { value: "300" } })
  expect(fireEvent.keyDown(number, { key: "Enter" })).toBe(false) // default prevented: no implicit submit
  fireEvent.click(screen.getByRole("button", { name: "Call" }))
  expect(engine.value.dial).toHaveBeenCalledWith("300")
  expect(document.querySelectorAll("form")).toHaveLength(1)
  expect(onSubmit).not.toHaveBeenCalled()
})

it("opens settings and logs from the header, and keeps Sign out away during a call", () => {
  engine.value.logs = [{ ts: 0, level: "warn", category: "sip.Transport", content: "Connected" }]
  const view = mount(<Phone />)
  fireEvent.click(screen.getByRole("button", { name: "Logs" }))
  expect(screen.getByRole("log").textContent).toContain("[sip.Transport] Connected")
  fireEvent.click(screen.getByRole("button", { name: "Clear" }))
  expect(engine.value.clearLogs).toHaveBeenCalled()

  fireEvent.click(screen.getByRole("button", { name: "Settings" }))
  fireEvent.click(screen.getByRole("checkbox", { name: "Do not disturb" }))
  expect(engine.value.setDoNotDisturb).toHaveBeenCalledWith(true)
  fireEvent.click(screen.getByRole("button", { name: "Settings" }))
  expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy()

  engine.value = { ...engine.value, call: call({ state: "active" }) }
  view.rerender(<VoipPhoneProvider getPhoneToken={vi.fn()} autoConnect={false}><Phone /></VoipPhoneProvider>)
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull()
})

it("runs an attended transfer: ask first, then complete", async () => {
  engine.value.call = call({ state: "active" })
  const view = mount(<Phone />)
  fireEvent.change(screen.getByRole("textbox", { name: "Transfer to" }), { target: { value: "200" } })
  fireEvent.click(screen.getByRole("button", { name: "Ask first" }))
  expect(engine.value.startAttendedTransfer).toHaveBeenCalledWith("200")
  await act(async () => {}) // the request settles

  engine.value = { ...engine.value, consult: call({ id: "c2", direction: "outbound", remote: "200", state: "active" }) }
  view.rerender(<VoipPhoneProvider getPhoneToken={vi.fn()} autoConnect={false}><Phone /></VoipPhoneProvider>)
  expect(screen.getByText(/Talking to/).textContent).toContain("200")
  fireEvent.click(screen.getByRole("button", { name: "Complete transfer" }))
  expect(engine.value.completeAttendedTransfer).toHaveBeenCalled()
})
