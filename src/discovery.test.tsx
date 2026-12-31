import React, { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import App from './App'
import ProfileFilters from './components/ProfileFilters'
import { shuffle } from './util/shuffle'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'

const { profiles, counterMounted } = vi.hoisted(() => ({
    counterMounted: vi.fn(),
    profiles: Array.from({ length: 18 }, (_, index) => ({
        id: String(index + 1),
        name: `Developer ${String(index + 1).padStart(2, '0')}`,
        jobTitle:
            index < 16
                ? [
                      'Frontend Developer',
                      'Frontend Developer / Backend Developer',
                      'Senior Frontend React Engineer',
                  ][index % 3]
                : 'Backend Developer',
        location: { country: index < 17 ? 'Canada' : 'United States' },
        normalized: { countries: [index < 17 ? 'CA' : 'US'] },
        links: {},
        skills:
            index < 16
                ? [' React ', 'TypeScript', 'react']
                : index === 16
                  ? ['React']
                  : undefined,
    })),
}))
vi.mock('./assets/persons.json', () => ({ default: profiles }))
vi.mock('./util/shuffle', () => ({
    shuffle: vi.fn((people) => {
        people.reverse()
        return people.length
    }),
}))
vi.mock('react-countup', () => ({
    default: ({ end }: { end: number }) => {
        useEffect(() => {
            counterMounted()
        }, [])
        return <span>{end}</span>
    },
}))

vi.mock('./components/Map', () => ({ default: () => null }))

let container: any
let root: ReturnType<typeof createRoot>
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    window.history.replaceState({}, '', '/')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
})
afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.clearAllMocks()
})

function render(element = <App />, searchParams = '', onUrlUpdate = vi.fn()) {
    act(() =>
        root.render(
            <NuqsTestingAdapter
                searchParams={searchParams}
                hasMemory
                onUrlUpdate={onUrlUpdate}
            >
                {element}
            </NuqsTestingAdapter>
        )
    )
}
function button(text: string) {
    const found = [...container.querySelectorAll('button')].find(
        (element: Element) => element.textContent.trim() === text
    )
    if (!found) throw new Error(`Button not found: ${text}`)
    return found as HTMLElement
}

function click(element: HTMLElement) {
    act(() => element.click())
}

function type(input: HTMLInputElement, value: string) {
    act(() => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value'
        )!.set!.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
    })
}

function checkbox(text: string): HTMLInputElement {
    const label = checkboxLabels(container).find(
        (element: Element) => element.textContent.trim() === text
    )
    if (!label) throw new Error(`Checkbox label not found: ${text}`)
    const input = label.querySelector('input')
    if (!input) throw new Error(`Checkbox input not found: ${text}`)
    return input as HTMLInputElement
}

function checkboxLabels(element: Element) {
    return [...element.querySelectorAll('label')].filter((label) =>
        label.querySelector('input[type="checkbox"]')
    )
}

const cardNames = () =>
    [...container.querySelectorAll('.card .name')].map(
        (element) => element.textContent
    )
const resultCount = () =>
    container.querySelector('.developer-results__count').textContent

describe('recruiter discovery', () => {
    test('lists role spelling variants once and matches every variant', () => {
        render()
        click(button('Role'))
        const labels = checkboxLabels(container).map((label) =>
            label.textContent.trim()
        )
        expect(labels).toEqual(['Backend Developer', 'Frontend Developer'])
        click(checkbox('Frontend Developer'))
        expect(resultCount()).toContain('16 matching developers')
        expect(container.textContent).toContain('Other roles')
    })

    test('searches role options using the same spelling normalization', () => {
        render()
        click(button('Role'))
        const search = container.querySelector('#role-options-search')
        for (const query of [' FRONT-END ', 'front end', 'frontend']) {
            type(search, query)
            expect(
                checkboxLabels(container).map((label) =>
                    label.textContent.trim()
                )
            ).toEqual(['Frontend Developer'])
        }
        type(search, '   ')
        expect(checkboxLabels(container)).toHaveLength(2)
    })

    test('keeps a dropdown open when blur has no related target', () => {
        render(
            <ProfileFilters
                countries={[]}
                selectedCountries={[]}
                onCountryChange={vi.fn()}
                jobTitles={[]}
                selectedJobTitles={[]}
                onJobTitleChange={vi.fn()}
                skills={['React']}
                selectedSkills={[]}
                onSkillChange={vi.fn()}
                sortOption="default"
                onSortChange={vi.fn()}
                onClear={vi.fn()}
            />
        )

        click(button('Required skills'))
        const search = container.querySelector(
            '#required-skills-options-search'
        )
        act(() => {
            search.dispatchEvent(
                new FocusEvent('focusout', {
                    bubbles: true,
                    relatedTarget: null,
                })
            )
        })

        expect(button('Required skills').getAttribute('aria-expanded')).toBe(
            'true'
        )
        expect(container.querySelector('#required-skills-options')).toBeTruthy()
    })

    test('preserves the profile and global country statistics when filtering', () => {
        render()
        const stats = () =>
            [...container.querySelectorAll('.developer-results__stats dd')].map(
                (element) => element.textContent
            )
        expect(
            container.querySelector('.developer-results__stats').textContent
        ).toContain('Total Countries')
        expect(stats()).toEqual(['18', '2'])
        click(button('Required skills'))
        click(checkbox('TypeScript'))
        expect(stats()).toEqual(['18', '2'])
        expect(resultCount()).toContain('16 matching developers')
    })

    test('does not remount the statistics counters when search or filters change', () => {
        render()
        expect(counterMounted).toHaveBeenCalledTimes(2)
        const counters = [
            ...container.querySelectorAll('.developer-results__stats dd span'),
        ]
        type(container.querySelector('input[type="search"]'), 'Developer 01')
        type(container.querySelector('input[type="search"]'), 'Developer')
        click(button('Required skills'))
        click(checkbox('React'))
        click(button('Clear filters'))
        expect(counterMounted).toHaveBeenCalledTimes(2)
        expect([
            ...container.querySelectorAll('.developer-results__stats dd span'),
        ]).toEqual(counters)
    })

    test.each([
        ['Required skills', '#required-skills-options'],
        ['Country', '#country-options'],
        ['Role', '#role-options'],
    ])(
        '%s focuses its search and consistently dismisses on Escape, outside clicks and focus leaving',
        (label, selector) => {
            render()
            const trigger = button(label)
            click(trigger)
            let input = container.querySelector(`${selector} input`)
            expect(document.activeElement).toBe(input)
            const option = container.querySelector(
                `${selector} input[type="checkbox"]`
            )
            act(() => option.focus())
            expect(container.querySelector(selector)).not.toBeNull()
            act(() =>
                option.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                    })
                )
            )
            expect(container.querySelector(selector)).toBeNull()
            expect(document.activeElement).toBe(trigger)

            click(trigger)
            act(() =>
                document.body.dispatchEvent(
                    new Event('pointerdown', { bubbles: true })
                )
            )
            expect(container.querySelector(selector)).toBeNull()

            click(trigger)
            act(() => button('Clear filters').focus())
            expect(container.querySelector(selector)).toBeNull()
            expect(document.activeElement).toBe(button('Clear filters'))
            expect(trigger.getAttribute('aria-expanded')).toBe('false')
        }
    )

    test('filters by all selected skills and displays normalized matching badges', () => {
        render()
        expect(resultCount()).toContain('18 matching developers')
        click(button('Required skills'))
        expect((document.activeElement as HTMLElement).id).toBe(
            'required-skills-options-search'
        )
        expect(
            container.querySelectorAll(
                '#required-skills-options input[type="checkbox"]'
            )
        ).toHaveLength(2)
        click(checkbox('React'))
        expect(resultCount()).toContain('17 matching developers')
        click(checkbox('TypeScript'))
        expect(resultCount()).toContain('16 matching developers')
        expect(cardNames()).toHaveLength(16)
        expect(container.querySelectorAll('.skill-chip--matched')).toHaveLength(
            32
        )
        expect(container.textContent).toContain(
            'Self-reported skills (not verified)'
        )
        expect(container.textContent).not.toContain('Show More')
        click(
            container.querySelector(
                '[aria-label="Remove required skill TypeScript"]'
            )
        )
        expect(resultCount()).toContain('17 matching developers')
        expect(
            container.querySelector(
                '[aria-label="Remove required skill TypeScript"]'
            )
        ).toBeNull()
    })

    test('searches skill options and supports Escape and outside dismissal', () => {
        render()
        click(button('Required skills'))
        const input = container.querySelector('#required-skills-options-search')
        type(input, 'type')
        expect(
            container.querySelectorAll(
                '#required-skills-options input[type="checkbox"]'
            )
        ).toHaveLength(1)
        type(input, 'unlisted')
        expect(container.textContent).toContain(
            'No declared skills match this search.'
        )
        act(() =>
            input.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
            )
        )
        expect(container.querySelector('#required-skills-options')).toBeNull()
        expect(document.activeElement).toBe(button('Required skills'))
        click(button('Required skills'))
        act(() =>
            document.body.dispatchEvent(
                new Event('pointerdown', { bubbles: true })
            )
        )
        expect(container.querySelector('#required-skills-options')).toBeNull()
    })

    test('searches country options case-insensitively with whitespace normalization and no typo correction', () => {
        render()
        click(button('Country'))
        const search = container.querySelector('#country-options-search')
        const labels = () =>
            checkboxLabels(container.querySelector('#country-options')).map(
                (label) => label.textContent.trim()
            )
        type(search, '  uNiTeD    StAtEs  ')
        expect(labels()).toEqual(['United States'])
        type(search, 'Canda')
        expect(labels()).toEqual([])
        type(search, '   ')
        expect(labels()).toEqual(['Canada', 'United States'])
    })

    test('searches skill options case-insensitively with whitespace normalization and no typo correction', () => {
        render()
        click(button('Required skills'))
        const search = container.querySelector(
            '#required-skills-options-search'
        )
        const matches = () =>
            container.querySelectorAll(
                '#required-skills-options input[type="checkbox"]'
            ).length
        type(search, '  typescript  ')
        expect(matches()).toBe(1)
        type(search, 'typscript')
        expect(container.textContent).toContain(
            'No declared skills match this search.'
        )
        type(search, '   ')
        expect(matches()).toBe(2)
    })

    test('keeps order stable during searches and shuffles only when explicitly requested', () => {
        render()
        const order = cardNames()
        expect(shuffle).toHaveBeenCalledTimes(1)
        const inputs = container.querySelectorAll('input[type="search"]')
        type(inputs[0], 'Developer')
        expect(cardNames()).toEqual(order)
        expect(inputs[1].value).toBe('Developer')
        type(inputs[1], '')
        expect(inputs[0].value).toBe('')
        expect(cardNames()).toEqual(order)
        expect(shuffle).toHaveBeenCalledTimes(1)
        click(button('Shuffle'))
        expect(shuffle).toHaveBeenCalledTimes(2)
        expect(cardNames()).not.toEqual(order)
        expect(profiles[0].id).toBe('1')
    })

    test('resets pagination when criteria change and hides Show More at the end', () => {
        render()
        expect(cardNames()).toHaveLength(16)
        click(button('Show More'))
        expect(cardNames()).toHaveLength(18)
        expect(container.textContent).not.toContain('Show More')
        type(container.querySelector('input[type="search"]'), 'Developer')
        expect(cardNames()).toHaveLength(16)
        click(button('Show More'))
        click(button('Required skills'))
        click(checkbox('React'))
        expect(resultCount()).toContain('17 matching developers')
        expect(cardNames()).toHaveLength(16)
        click(button('Show More'))
        expect(cardNames()).toHaveLength(17)
        expect(container.textContent).not.toContain('Show More')
    })

    test('resets pagination on sort changes and clears the sort and option search', () => {
        render()
        click(button('Show More'))
        const select = container.querySelector('[aria-label="Sort developers"]')
        act(() => {
            select.value = 'name-asc'
            select.dispatchEvent(new Event('change', { bubbles: true }))
        })
        expect(cardNames()).toHaveLength(16)
        expect(cardNames()[0]).toBe('Developer 01')
        click(button('Required skills'))
        type(container.querySelector('#required-skills-options-search'), 'type')
        click(checkbox('TypeScript'))
        click(button('Clear filters'))
        expect(select.value).toBe('default')
        expect(resultCount()).toContain('18 matching developers')
        click(button('Required skills'))
        expect(
            container.querySelector('#required-skills-options-search').value
        ).toBe('')
        expect(
            container.querySelectorAll(
                '#required-skills-options input[type="checkbox"]'
            )
        ).toHaveLength(2)
    })

    test.each([
        ['Country', 'Canada'],
        ['Role', 'Frontend Developer'],
    ])('resets pagination when a %s filter changes', (filterLabel, option) => {
        render()
        click(button('Show More'))
        expect(cardNames()).toHaveLength(18)
        click(button(filterLabel))
        click(checkbox(option))
        click(checkbox(option))
        expect(resultCount()).toContain('18 matching developers')
        expect(cardNames()).toHaveLength(16)
        expect(button('Show More')).toBeTruthy()
    })

    test('keeps the results list mounted when criteria change', () => {
        render()
        const results = container.querySelector('.developer-results')
        type(container.querySelector('input[type="search"]'), 'Developer')
        click(button('Country'))
        click(checkbox('Canada'))
        click(button('Role'))
        click(checkbox('Frontend Developer'))
        click(button('Required skills'))
        click(checkbox('React'))
        const select = container.querySelector('[aria-label="Sort developers"]')
        act(() => {
            select.value = 'name-asc'
            select.dispatchEvent(new Event('change', { bubbles: true }))
        })
        click(button('Clear filters'))
        expect(container.querySelector('.developer-results')).toBe(results)
    })

    test('clear filters from the empty-results message also clears open option searches', () => {
        render()
        click(button('Country'))
        type(container.querySelector('#country-options input'), 'United States')
        click(button('Role'))
        type(container.querySelector('#role-options input'), 'Backend')
        click(button('Required skills'))
        type(container.querySelector('#required-skills-options-search'), 'type')
        click(checkbox('TypeScript'))
        type(
            container.querySelector('input[type="search"]'),
            'no such developer'
        )
        expect(resultCount()).toContain('0 matching developers')
        click(container.querySelector('.developer-results__empty button'))
        expect(resultCount()).toContain('18 matching developers')
        expect(container.querySelector('#required-skills-options')).toBeNull()
        click(button('Required skills'))
        expect(
            container.querySelector('#required-skills-options-search').value
        ).toBe('')
    })

    test('combines country, role and text with skills, and clears all filters from zero results', () => {
        render()
        click(button('Required skills'))
        click(checkbox('React'))
        click(button('Country'))
        click(checkbox('Canada'))
        click(button('Role'))
        click(checkbox('Frontend Developer'))
        type(container.querySelector('input[type="search"]'), 'Developer 01')
        expect(resultCount()).toContain('1 matching developer')
        expect(cardNames()).toEqual(['Developer 01'])
        click(button('Country (1)'))
        click(checkbox('Canada'))
        click(checkbox('United States'))
        expect(resultCount()).toContain('0 matching developers')
        expect(container.textContent).toContain(
            'No developers match your criteria'
        )
        const clearButtons = [...container.querySelectorAll('button')].filter(
            (element) => element.textContent.trim() === 'Clear filters'
        )
        click(clearButtons[1])
        expect(resultCount()).toContain('18 matching developers')
        expect(container.querySelector('input[type="search"]').value).toBe('')
        expect(
            container.querySelector('[aria-label="Selected required skills"]')
        ).toBeNull()
        expect(button('Country')).toBeTruthy()
        expect(button('Role')).toBeTruthy()
        expect(
            container.querySelector('[aria-label="Sort developers"]').value
        ).toBe('default')
        expect(cardNames()).toHaveLength(16)
    })

    test('explains the rollout when no profiles have declared skills', () => {
        render(
            <ProfileFilters
                countries={[]}
                selectedCountries={[]}
                onCountryChange={vi.fn()}
                jobTitles={[]}
                selectedJobTitles={[]}
                onJobTitleChange={vi.fn()}
                skills={[]}
                selectedSkills={[]}
                onSkillChange={vi.fn()}
                sortOption="default"
                onSortChange={vi.fn()}
                onClear={vi.fn()}
            />
        )
        expect(container.textContent).toContain(
            'No profiles have declared skills yet.'
        )
        expect(
            container.querySelector('[aria-controls="required-skills-options"]')
        ).toBeNull()
    })

    test('clears an active dropdown search and closes the dropdown', () => {
        render()

        click(button('Required skills'))
        type(container.querySelector('#required-skills-options-search'), 'type')

        expect(
            container.querySelector('#required-skills-options-search').value
        ).toBe('type')

        click(button('Clear filters'))

        expect(container.querySelector('#required-skills-options')).toBeNull()

        click(button('Required skills'))

        expect(
            container.querySelector('#required-skills-options-search').value
        ).toBe('')
    })
    test('restores search and filters from URL query parameters', () => {
        render(
            <App />,
            '?q=Developer&country=CA&role=Frontend+Developer&skill=React&sort=name-asc'
        )

        expect(
            (
                container.querySelector(
                    'input[type="search"]'
                ) as HTMLInputElement
            ).value
        ).toBe('Developer')

        expect(
            (
                container.querySelector(
                    '[aria-label="Sort developers"]'
                ) as HTMLSelectElement
            ).value
        ).toBe('name-asc')

        click(
            container.querySelector(
                '[data-filter="country"] button'
            ) as HTMLElement
        )
        expect(checkbox('Canada').checked).toBe(true)

        click(
            container.querySelector(
                '[data-filter="role"] button'
            ) as HTMLElement
        )
        expect(checkbox('Frontend Developer').checked).toBe(true)

        click(
            container.querySelector(
                '[data-filter="skills"] button'
            ) as HTMLElement
        )
        expect(checkbox('React').checked).toBe(true)
    })
    test('updates the URL with push history when a filter changes', async () => {
        const onUrlUpdate = vi.fn()
        render(<App />, '', onUrlUpdate)

        click(button('Country'))
        click(checkbox('Canada'))

        await act(async () => {
            await vi.waitFor(() => {
                expect(onUrlUpdate).toHaveBeenCalled()
            })
        })

        const update =
            onUrlUpdate.mock.calls[onUrlUpdate.mock.calls.length - 1][0]

        expect(update.searchParams.getAll('country')).toEqual(['CA'])
        expect(update.options.history).toBe('push')
    })
    test('updates the URL with replace history when search changes', async () => {
        const onUrlUpdate = vi.fn()
        render(<App />, '', onUrlUpdate)

        type(
            container.querySelector('input[type="search"]') as HTMLInputElement,
            'Developer'
        )

        await act(async () => {
            await vi.waitFor(() => {
                expect(onUrlUpdate).toHaveBeenCalled()
            })
        })

        const update =
            onUrlUpdate.mock.calls[onUrlUpdate.mock.calls.length - 1][0]

        expect(update.searchParams.get('q')).toBe('Developer')
        expect(update.options.history).toBe('replace')
    })
})

describe('command palette', () => {
    const palette = () => container.querySelector('.command-palette')
    const paletteInput = () =>
        container.querySelector('.command-palette__input')

    function pressKey(
        init: KeyboardEventInit,
        target: EventTarget = document.activeElement ?? document.body
    ) {
        let event!: KeyboardEvent
        act(() => {
            event = new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                ...init,
            })
            target.dispatchEvent(event)
        })
        return event
    }

    const openPalette = () => pressKey({ key: 'k', ctrlKey: true })

    test('opens with Cmd+K or Ctrl+K and ignores a plain k', () => {
        render()
        const plain = pressKey({ key: 'k' })
        expect(plain.defaultPrevented).toBe(false)
        expect(palette()).toBeNull()

        const meta = pressKey({ key: 'k', metaKey: true })
        expect(meta.defaultPrevented).toBe(true)
        expect(palette()).not.toBeNull()
        expect(document.activeElement).toBe(paletteInput())
        pressKey({ key: 'Escape' }, paletteInput())

        const ctrl = openPalette()
        expect(ctrl.defaultPrevented).toBe(true)
        expect(palette()).not.toBeNull()
    })

    test('opens from the visible trigger button', () => {
        render()
        click(button('Quick filter (Cmd+K / Ctrl+K)'))
        expect(palette()).not.toBeNull()
    })

    test('does nothing on the map view', async () => {
        render()
        await act(async () => button('Map').click())
        const event = openPalette()
        expect(event.defaultPrevented).toBe(false)
        expect(palette()).toBeNull()
    })

    test('Escape closes the palette and returns focus to the opener', () => {
        render()
        const clear = button('Clear filters')
        act(() => clear.focus())
        openPalette()
        expect(document.activeElement).toBe(paletteInput())
        pressKey({ key: 'Escape' }, paletteInput())
        expect(palette()).toBeNull()
        expect(document.activeElement).toBe(clear)
    })

    test('Ctrl+K toggles the palette closed while it is open', () => {
        render()
        openPalette()
        openPalette()
        expect(palette()).toBeNull()
    })

    test('opening the palette from an open dropdown closes that dropdown', () => {
        render()
        click(button('Required skills'))
        openPalette()
        expect(palette()).not.toBeNull()
        expect(container.querySelector('#required-skills-options')).toBeNull()
    })

    function pick(query: string) {
        openPalette()
        type(paletteInput(), query)
        pressKey({ key: 'Enter' }, paletteInput())
    }

    test.each([
        ['dropdown', 'skill=react'],
        ['palette', 'skill=+rEaCt+&skill=REACT'],
    ])(
        'removes a shared skill in one click from the %s',
        async (control, query) => {
            const onUrlUpdate = vi.fn()
            render(<App />, `?${query}&sort=name-asc`, onUrlUpdate)
            expect(resultCount()).toContain('17 matching developers')
            click(button('Required skills (1)'))
            expect(checkbox('React').checked).toBe(true)
            expect(onUrlUpdate).not.toHaveBeenCalled()

            if (control === 'palette') {
                openPalette()
                type(paletteInput(), 'react')
                const option = palette().querySelector('[role="option"]')
                expect(option.textContent).toContain('React')
                expect(option.textContent).toContain('Selected')
                click(option)
                click(button('Required skills'))
            } else {
                click(checkbox('React'))
            }

            expect(checkbox('React').checked).toBe(false)
            expect(resultCount()).toContain('18 matching developers')
            await act(async () => {
                await vi.waitFor(() =>
                    expect(onUrlUpdate).toHaveBeenCalledTimes(1)
                )
            })
            const { searchParams } = onUrlUpdate.mock.calls[0][0]
            expect(searchParams.has('skill')).toBe(false)
            expect(searchParams.get('sort')).toBe('name-asc')
        }
    )

    test('keeps distinct unknown shared skills removable', () => {
        render(<App />, '?skill=React.js&skill=Rust&skill=react')
        click(button('Required skills (3)'))
        expect(checkbox('React').checked).toBe(true)
        for (const skill of ['React.js', 'Rust']) {
            expect(resultCount()).toContain('0 matching developers')
            click(
                container.querySelector(
                    `[aria-label="Remove required skill ${skill}"]`
                )
            )
        }
        expect(resultCount()).toContain('17 matching developers')
    })

    test('a skill picked in the palette updates the shared count and dropdown', () => {
        render()
        pick('typescript')
        expect(palette()).toBeNull()
        expect(resultCount()).toContain('16 matching developers')
        click(button('Required skills (1)'))
        expect(checkbox('TypeScript').checked).toBe(true)
    })

    test('country, role and sort picks update the count and visible controls', () => {
        render()
        pick('canada')
        expect(resultCount()).toContain('17 matching developers')
        expect(button('Country (1)')).toBeTruthy()
        pick('backend developer')
        expect(resultCount()).toContain('6 matching developers')
        expect(button('Role (1)')).toBeTruthy()
        pick('name z-a')
        expect(
            container.querySelector('[aria-label="Sort developers"]').value
        ).toBe('name-desc')
    })

    test('picking the same row again removes it', () => {
        render()
        pick('canada')
        expect(resultCount()).toContain('17 matching developers')
        pick('canada')
        expect(resultCount()).toContain('18 matching developers')
        expect(button('Country')).toBeTruthy()
    })

    test('Clear all filters from the palette clears open dropdown searches', () => {
        render()
        click(button('Required skills'))
        type(container.querySelector('#required-skills-options-search'), 'type')
        pick('clear')
        expect(container.querySelector('#required-skills-options')).toBeNull()
        expect(resultCount()).toContain('18 matching developers')
        click(button('Required skills'))
        expect(
            container.querySelector('#required-skills-options-search').value
        ).toBe('')
    })

    test('focus returns to the trigger after a palette pick', () => {
        render()
        const trigger = button('Quick filter (Cmd+K / Ctrl+K)')
        act(() => trigger.focus())
        click(trigger)
        expect(document.activeElement).toBe(paletteInput())
        type(paletteInput(), 'canada')
        pressKey({ key: 'Enter' }, paletteInput())
        expect(document.activeElement).toBe(trigger)
    })
})

describe('compare hint', () => {
    const hintText = 'Select at least 2 developers to compare'
    const compareButton = () => button('Compare developers')
    const hint = () => container.querySelector('#profile-compare-hint')
    function selectForComparison(count: number) {
        for (let index = 0; index < count; index++) {
            const toggle = container.querySelector(
                '.profile-compare-toggle:not(.profile-compare-toggle--selected)'
            )
            if (!toggle) throw new Error('Compare toggle not found')
            click(toggle)
        }
    }

    test('shows the hint and links it to the disabled button with nothing selected', () => {
        render()
        expect(compareButton().hasAttribute('disabled')).toBe(true)
        expect(hint().textContent).toBe(hintText)
        expect(compareButton().getAttribute('aria-describedby')).toBe(
            'profile-compare-hint'
        )
    })

    test('keeps the hint with one developer selected', () => {
        render()
        selectForComparison(1)
        expect(container.textContent).toContain('1 of 3 developers selected')
        expect(compareButton().hasAttribute('disabled')).toBe(true)
        expect(hint().textContent).toBe(hintText)
        expect(compareButton().getAttribute('aria-describedby')).toBe(
            'profile-compare-hint'
        )
    })

    test('hides the hint once two or more developers are selected', () => {
        render()
        selectForComparison(2)
        expect(compareButton().hasAttribute('disabled')).toBe(false)
        expect(hint()).toBeNull()
        expect(container.textContent).not.toContain(hintText)
        expect(compareButton().hasAttribute('aria-describedby')).toBe(false)
        selectForComparison(1)
        expect(container.textContent).toContain('3 of 3 developers selected')
        expect(hint()).toBeNull()
    })

    test('brings the hint back after the selection is cleared', () => {
        render()
        selectForComparison(2)
        click(button('Clear selection'))
        expect(hint().textContent).toBe(hintText)
        expect(compareButton().hasAttribute('disabled')).toBe(true)
    })
})
