import React, {
    useEffect,
    useRef,
    useState,
    useMemo,
    lazy,
    Suspense,
} from 'react'
import { useQueryStates } from 'nuqs'
import {
    profileQueryParsers,
    profileQueryUrlKeys,
} from './util/profileQueryState'
import Search from './components/Search'
import { shuffle } from './util/shuffle'
import MapSkeleton from './components/MapSkeleton'
import './styles/SearchBarMobileView.scss'
import BatchCards from './components/BatchCards'
import ProfileFilters from './components/ProfileFilters'
import Navbar from './components/Navbar'
import persons from './assets/persons.json'
import { pageNames } from './util/pageNames'
import Person from './interfaces/person'
import ProfileCompare from './components/ProfileCompare'
import {
    MAX_COMPARE_PROFILES,
    toggleProfileComparison,
} from './util/profileComparison'
import {
    emptyCriteria,
    filterProfiles,
    getJobTitleOptions,
    ProfileCriteria,
    SortOption,
} from './util/filterProfiles'
import { normalizeSkills, skillKey } from './util/skills'
import './styles/DeveloperDiscovery.scss'
import CountUp from 'react-countup'
import { getCountryOptions } from './util/personCountries'
import CommandPalette from './components/CommandPalette'
import { buildPaletteCommands, isPaletteShortcut } from './util/paletteCommands'
const SimpleMap = lazy(() => import('./components/Map'))

const profiles: Person[] = persons
// Countries are normalized to ISO codes during JSON aggregation
const countries = getCountryOptions(profiles)
const totalCountries = countries.length

const jobTitles = getJobTitleOptions(profiles)
const skills = normalizeSkills(
    profiles.flatMap((person) => person.skills || [])
).sort((a, b) => a.localeCompare(b))

const skillLabels = new Map(skills.map((skill) => [skillKey(skill), skill]))

const style: React.CSSProperties = {
    padding: '1rem',
    width: '100%',
    margin: '0 0 2rem 0',
    zIndex: 1,
    borderRadius: '5px',
}
const responsiveSearch = {
    width: '100%',
    marginBottom: '0.5rem',
    padding: '0.5rem',
}
function toggleSelection(current: string[], value: string) {
    return current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
}

function App() {
    const profileFiltersRef = useRef<{ clearFilters: () => void } | null>(null)
    const [query, setCriteria] = useQueryStates(profileQueryParsers, {
        urlKeys: profileQueryUrlKeys,
        history: 'replace',
        clearOnDefault: true,
    })
    const criteria = useMemo(
        () => ({
            ...query,
            skills: normalizeSkills(query.skills).map(
                (skill) => skillLabels.get(skillKey(skill)) ?? skill
            ),
        }),
        [query]
    )
    const [batch, setBatch] = useState(1)
    const [selectedProfileIds, setSelectedProfileIds] = useState<string[]>([])
    const [isCompareOpen, setIsCompareOpen] = useState(false)
    const [comparisonLimitMessage, setComparisonLimitMessage] = useState('')
    const [people, setPeople] = useState(() => {
        const initialPeople = [...profiles]
        shuffle(initialPeople)
        return initialPeople
    })

    const [map, setMap] = useState(false)
    const [mapOrHomeTitle, setMapOrHomeTitle] = useState(pageNames.map) // pageNames.map is default
    const [paletteOpen, setPaletteOpen] = useState(false)

    // Cmd+K or Ctrl+K toggles the palette on the discovery view only. The map
    // view shows no filters, so the shortcut is ignored there.
    useEffect(() => {
        if (map) return
        function onKeyDown(event: KeyboardEvent) {
            if (!isPaletteShortcut(event)) return
            event.preventDefault()
            setPaletteOpen((open) => !open)
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [map])

    const filteredPersons = useMemo(
        () => filterProfiles(people, criteria),
        [people, criteria]
    )
    const selectedProfiles = useMemo(
        () =>
            selectedProfileIds
                .map((id) => profiles.find((person) => person.id === id))
                .filter((person): person is Person => person !== undefined),
        [selectedProfileIds]
    )

    const canCompare = selectedProfileIds.length >= 2

    function handleCompareToggle(profileId: string) {
        const next = toggleProfileComparison(selectedProfileIds, profileId)

        setComparisonLimitMessage(
            next === selectedProfileIds
                ? `You can compare up to ${MAX_COMPARE_PROFILES} developers at a time.`
                : ''
        )
        setSelectedProfileIds(next)
    }

    function clearComparison() {
        setSelectedProfileIds([])
        setComparisonLimitMessage('')
        setIsCompareOpen(false)
    }

    // Any change to search, filters, or sort starts pagination over
    function updateCriteria(
        update: React.SetStateAction<ProfileCriteria>,
        history: 'push' | 'replace' = 'push'
    ) {
        const nextCriteria =
            typeof update === 'function' ? update(criteria) : update

        void setCriteria(nextCriteria, { history })
        setBatch(1)
    }

    useEffect(() => {
        setBatch(1)
    }, [criteria])

    function setSearch(search: string) {
        updateCriteria((current) => ({ ...current, search }), 'replace')
    }

    function onSearchChange(event: React.ChangeEvent<HTMLInputElement>) {
        setSearch(event.target.value)
    }

    // Shared by the visible filters and the command palette, so both paths
    // write the same criteria state.
    function toggleCountry(country: string) {
        updateCriteria((current) => ({
            ...current,
            countries: toggleSelection(current.countries, country),
        }))
    }

    function toggleJobTitle(jobTitle: string) {
        updateCriteria((current) => ({
            ...current,
            jobTitles: toggleSelection(current.jobTitles, jobTitle),
        }))
    }

    function toggleSkill(skill: string) {
        updateCriteria((current) => ({
            ...current,
            skills: toggleSelection(current.skills, skill),
        }))
    }

    function setSort(sort: SortOption) {
        updateCriteria((current) => ({ ...current, sort }))
    }

    function clearFilters() {
        updateCriteria(emptyCriteria)
    }

    function goBack() {
        setPaletteOpen(false)
        setMap(!map)
        setMapOrHomeTitle(map ? pageNames.map : pageNames.home)
        updateCriteria((current) => ({ ...current, search: '' }), 'replace')
    }

    function shufflePeopleOnClick() {
        const shuffledPeople = [...people]
        shuffle(shuffledPeople)
        setPeople(shuffledPeople)
    }

    const filterProps = {
        countries,
        selectedCountries: criteria.countries,
        onCountryChange: toggleCountry,
        jobTitles,
        selectedJobTitles: criteria.jobTitles,
        onJobTitleChange: toggleJobTitle,
        skills,
        selectedSkills: criteria.skills,
        onSkillChange: toggleSkill,
        sortOption: criteria.sort,
        onSortChange: setSort,
        onClear: clearFilters,
    }
    const paletteCommands = paletteOpen
        ? buildPaletteCommands({
              ...filterProps,
              onClear: () => profileFiltersRef.current?.clearFilters(),
          })
        : []

    return (
        <div className="flex flex-column min-vh-100 tc">
            <header className="app-bar custom--unselectable top-0 w-100 custom--shadow-4 z-9999">
                <Navbar
                    onLogoClick={goBack}
                    onSearchChange={onSearchChange}
                    searchValue={criteria.search}
                    onMapClick={goBack}
                    mapOrHomeTitle={mapOrHomeTitle}
                    shufflePeopleOnClick={shufflePeopleOnClick}
                />
            </header>
            <main className="flex-auto">
                {map ? (
                    <Suspense fallback={<MapSkeleton />}>
                        <SimpleMap />
                    </Suspense>
                ) : (
                    <>
                        <div
                            className="visible-on-mobileview-only surface-panel"
                            style={style}
                        >
                            <Search
                                onSearchChange={onSearchChange}
                                value={criteria.search}
                                responsiveSearch={responsiveSearch}
                            />
                        </div>
                        <ProfileFilters
                            ref={profileFiltersRef}
                            {...filterProps}
                            onOpenCommandPalette={() => setPaletteOpen(true)}
                        />
                        <CommandPalette
                            open={paletteOpen}
                            onClose={() => setPaletteOpen(false)}
                            commands={paletteCommands}
                            onSearch={setSearch}
                        />
                        <p
                            className="developer-results__count"
                            role="status"
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            {filteredPersons.length} matching{' '}
                            {filteredPersons.length === 1
                                ? 'developer'
                                : 'developers'}
                        </p>
                        <dl className="developer-results__stats">
                            <div>
                                <dt>Total Profiles</dt>
                                <dd>
                                    <CountUp end={profiles.length} delay={1} />
                                </dd>
                            </div>
                            <div>
                                <dt>Total Countries</dt>
                                <dd>
                                    <CountUp end={totalCountries} delay={1} />
                                </dd>
                            </div>
                        </dl>
                        <div className="profile-compare-entry">
                            <div>
                                <strong>
                                    {selectedProfileIds.length} of{' '}
                                    {MAX_COMPARE_PROFILES} developers selected
                                </strong>

                                {comparisonLimitMessage && (
                                    <p role="status">
                                        {comparisonLimitMessage}
                                    </p>
                                )}
                            </div>

                            <div className="profile-compare-entry__actions">
                                {selectedProfileIds.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={clearComparison}
                                    >
                                        Clear selection
                                    </button>
                                )}

                                <button
                                    type="button"
                                    disabled={!canCompare}
                                    aria-describedby={
                                        canCompare
                                            ? undefined
                                            : 'profile-compare-hint'
                                    }
                                    onClick={() => setIsCompareOpen(true)}
                                >
                                    Compare developers
                                </button>

                                {!canCompare && (
                                    <p
                                        id="profile-compare-hint"
                                        className="profile-compare-entry__hint"
                                    >
                                        Select at least 2 developers to compare
                                    </p>
                                )}
                            </div>
                        </div>

                        {isCompareOpen && selectedProfiles.length >= 2 ? (
                            <ProfileCompare
                                persons={selectedProfiles}
                                selectedSkills={criteria.skills}
                                onClear={clearComparison}
                                onRemove={handleCompareToggle}
                                onBack={() => setIsCompareOpen(false)}
                            />
                        ) : (
                            <BatchCards
                                persons={filteredPersons}
                                batch={batch}
                                selectedSkills={criteria.skills}
                                selectedProfileIds={selectedProfileIds}
                                comparisonLimitReached={
                                    selectedProfileIds.length >=
                                    MAX_COMPARE_PROFILES
                                }
                                onCompareToggle={handleCompareToggle}
                                onShowMore={() =>
                                    setBatch((current) => current + 1)
                                }
                                onClear={() =>
                                    profileFiltersRef.current?.clearFilters()
                                }
                            />
                        )}
                    </>
                )}
            </main>
            <footer className="app-bar custom--unselectable w-100 h3 flex items-center justify-center z-2">
                <div className="flex items-center">
                    Copyright © {new Date().getFullYear()} by Zero to Mastery.
                    All Rights Reserved. &nbsp;&nbsp;
                    <a
                        href="https://github.com/zero-to-mastery/ZtM-Job-Board"
                        title="Repository"
                        aria-label="Visit ZtM Job Board repository on GitHub"
                        target="_blank"
                        style={{ color: 'inherit' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                        </svg>
                    </a>
                </div>
            </footer>
            <div className="custom--top-button">
                <button
                    type="button"
                    aria-label="Back to top"
                    onClick={() => {
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                    }}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        fill="currentColor"
                        className="bi bi-arrow-up"
                        viewBox="0 0 16 16"
                        aria-hidden="true"
                    >
                        <path
                            fillRule="evenodd"
                            d="M8 15a.5.5 0 0 0 .5-.5V2.707l3.146 3.147a.5.5 0 0 0 .708-.708l-4-4a.5.5 0 0 0-.708 0l-4 4a.5.5 0 1 0 .708.708L7.5 2.707V14.5a.5.5 0 0 0 .5.5z"
                        />
                    </svg>
                </button>
            </div>
        </div>
    )
}

export default App
