import { expect, test } from 'claude-code/testing'

const BAND = { plugin: 'glance', component: 'AbovePrompt', props: { hasSurvey: false } } as const

const NOW = Date.parse('2026-10-29T12:00:00Z')

test('the band shows folder, context and both limits, and no model before the first request', async ($, on) => {
  on('process.run', () => ({ value: { stdout: '+0100\n', stderr: '', exitCode: 0 } }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: undefined }))
  on('session.usage', () => ({
    value: {
      startedAt: NOW,
      context: { tokens: 300_000, window: 1_000_000, percent: 30 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 7, resetsAt: '2026-10-29T15:29:00Z' },
        { kind: 'seven_day', percentUsed: 98, resetsAt: '2026-10-31T19:59:00Z' },
      ],
    },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/home/dev/my-app', surface: 'terminal', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /my-app/ }))?.text).toBe('📁 my-app')
    expect(await ui.find({ type: 'Text', text: /⚙️/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /1000k/ }))?.text).toBe('300k/1000k (30%)')
    expect((await ui.find({ type: 'Text', text: /resets in/ }))?.text).toBe(' ↺ resets in 3 hr 29 min')
    expect((await ui.find({ type: 'Text', text: /resets Sat/ }))?.text).toBe(' ↺ resets Sat 31 Oct 20:59')
    await ui.unmount()
  }
})

test('the reset times can be hidden', { options: { showFiveHourReset: false, showWeeklyReset: false } }, async ($, on) => {
  on('process.run', () => ({ value: { stdout: '+0100\n', stderr: '', exitCode: 0 } }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: undefined }))
  on('session.usage', () => ({
    value: {
      startedAt: NOW,
      context: { window: 1_000_000 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 7, resetsAt: '2026-10-29T15:29:00Z' },
        { kind: 'seven_day', percentUsed: 98, resetsAt: '2026-10-31T19:59:00Z' },
      ],
    },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/tmp/demo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /98%/ }))?.text).toBe(' 98%')
  expect(await ui.find({ type: 'Text', text: /resets/ })).toBeUndefined()
  await ui.unmount()
})

const EDIT = {
  tool_use_id: 'toolu_1',
  tool: 'Edit',
  isErrored: false,
  output: {
    filePath: '/tmp/a.ts',
    structuredPatch: [{ oldStart: 1, oldLines: 2, newStart: 1, newLines: 3, lines: [' a', '-b', '+c', '+d'] }],
  },
}

test('a diff shows by default and a click hides it', async $ => {
  const ui = await $.ui.mount({ plugin: 'glance', component: 'ToolResult', surface: 'terminal', props: EDIT })
  expect(await ui.find({ type: 'Button', key: 'hide-diff' })).toBeDefined()
  await ui.press({ key: 'hide-diff' })
  expect(await ui.find({ type: 'Text', text: '+2' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '-1' })).toBeDefined()
  await ui.press({ key: 'show-diff' })
  expect(await ui.find({ type: 'Button', key: 'hide-diff' })).toBeDefined()
  await ui.unmount()
})

test('diffs start hidden when the option is off', { options: { showDiffs: false } }, async $ => {
  const ui = await $.ui.mount({ plugin: 'glance', component: 'ToolResult', surface: 'terminal', props: EDIT })
  expect(await ui.find({ type: 'Button', key: 'show-diff' })).toBeDefined()
  await ui.unmount()
})
