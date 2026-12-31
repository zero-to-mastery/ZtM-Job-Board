// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
    emptyCriteria,
    filterProfiles,
    getJobTitleOptions,
    jobTitleKey,
} from './filterProfiles'
import { resolveCountry } from './countries/resolveCountry.ts'
import { buildSearchIndex } from '../../scripts/lib/search-index.ts'
import type Person from '../interfaces/person'

const profile = (
    id: string,
    name: string,
    skills: string[] | undefined,
    country: string,
    jobTitle: string | undefined
): Person => ({
    id,
    name,
    skills,
    location: { country },
    normalized: { countries: resolveCountry(country).countries },
    links: {},
    jobTitle,
})

describe('role families', () => {
    test.each<[string, string, string[]]>([
        ['Dot Net Devoloper', 'Dot Net Developer', ['Other roles']],
        [
            'Fronted Web Developer',
            'Frontend Web Developer',
            ['Frontend Developer', 'Web Developer'],
        ],
        [
            'FullStak/Software Developer',
            'Full Stack/Software Developer',
            ['Full Stack Developer', 'Software Developer'],
        ],
        [
            'Senior FrontEnd Developper',
            'Senior Frontend Developer',
            ['Frontend Developer'],
        ],
        ['Web developper', 'Web Developer', ['Web Developer']],
    ])(
        'groups the submitted typo %s with %s',
        (original, corrected, families) => {
            const profiles = [original, corrected].map((title, index) =>
                profile(String(index), 'Developer', [], 'Canada', title)
            )
            expect(getJobTitleOptions(profiles)).toEqual(families)
            expect(getJobTitleOptions([profiles[0]])).toEqual(
                getJobTitleOptions([profiles[1]])
            )
            expect(
                filterProfiles(profiles, {
                    ...emptyCriteria,
                    jobTitles: families,
                })
            ).toEqual(profiles)
            expect(jobTitleKey(original)).toBe(jobTitleKey(corrected))
            expect(profiles[0].jobTitle).toBe(original)
        }
    )

    test('groups seniority and matches compound titles to each explicit family', () => {
        const titles = [
            'Frontend Developer',
            'Full Stack Developer',
            'Senior Frontend Developer',
            'Junior Frontend Developer',
            'Frontend Designer',
            'Frontend Developer / Backend Developer',
        ]
        const profiles = titles.map((title, index) =>
            profile(String(index), 'Developer', [], 'Canada', title)
        )
        expect(getJobTitleOptions(profiles)).toHaveLength(4)
        expect(
            filterProfiles(profiles, {
                ...emptyCriteria,
                jobTitles: ['front-end developer'],
            })
        ).toEqual([profiles[0], profiles[2], profiles[3], profiles[5]])
    })

    test.each<[string, string[]]>([
        ['Frontend Engineer', ['Frontend Developer']],
        ['Senior Frontend React Developer', ['Frontend Developer']],
        ['Junior Backend Python Engineer', ['Backend Developer']],
        [
            'Lead Full-Stack Web Developer',
            ['Full Stack Developer', 'Web Developer'],
        ],
        [
            'Full Stack Software Engineer',
            ['Full Stack Developer', 'Software Developer'],
        ],
    ])(
        'groups %s under its matching families without changing the title',
        (title, families) => {
            const profiles = [profile('1', 'Developer', [], 'Canada', title)]
            expect(getJobTitleOptions(profiles)).toEqual(families)
            expect(
                filterProfiles(profiles, {
                    ...emptyCriteria,
                    jobTitles: families,
                })
            ).toEqual(profiles)
            expect(profiles[0].jobTitle).toBe(title)
        }
    )

    test('keeps unmatched profiles in Other roles and their original titles searchable', () => {
        const titles = [
            'Aspiring Frontend Developer',
            'Frontend Project Manager',
            '',
            undefined,
        ]
        const profiles = titles.map((title, index) =>
            profile(String(index), 'Developer', [], 'Canada', title)
        )
        expect(getJobTitleOptions(profiles)).toEqual(['Other roles'])
        expect(
            filterProfiles(profiles, {
                ...emptyCriteria,
                jobTitles: ['Other roles'],
            })
        ).toEqual(profiles)
        expect(
            filterProfiles(profiles, {
                ...emptyCriteria,
                search: 'Project Manager',
            })
        ).toEqual([profiles[1]])
    })

    test.each<[string, string[]]>([
        ['Front-End-Developer', ['Frontend Developer']],
        ['Back-End-Engineer', ['Backend Developer']],
        ['Full-Stack-Dev', ['Full Stack Developer']],
        [
            'Software-Developer, Python-Developer, Full-Stack-Developer',
            ['Full Stack Developer', 'Software Developer'],
        ],
        ['Full-Stack-Development', ['Other roles']],
        ['Software Engineer', ['Software Developer']],
        ['Software Developer', ['Software Developer']],
        ['Full Stack Web Developer', ['Full Stack Developer', 'Web Developer']],
        [
            'Frontend Developer / Backend Developer',
            ['Backend Developer', 'Frontend Developer'],
        ],
        [
            'Frontend/Backend Developer',
            ['Backend Developer', 'Frontend Developer'],
        ],
        [
            'Front-end / Full-stack Web Developer',
            ['Frontend Developer', 'Full Stack Developer', 'Web Developer'],
        ],
        [
            'FullStak/Software Developer',
            ['Full Stack Developer', 'Software Developer'],
        ],
        [
            'Sofeware/Full Stack/Web Developer',
            ['Full Stack Developer', 'Software Developer', 'Web Developer'],
        ],
        [
            'Full Stack Mobile/Web Developer',
            ['Full Stack Developer', 'Mobile Developer', 'Web Developer'],
        ],
        [
            'Software Engineer, Full-stack/Frontend',
            [
                'Frontend Developer',
                'Full Stack Developer',
                'Software Developer',
            ],
        ],
        [
            'Software Engineer and Product Designer',
            ['Designer', 'Software Developer'],
        ],
        [
            'Software Engineer and Product Designer and Frontend',
            ['Designer', 'Software Developer'],
        ],
        ['DevOps & Cybersecurity', ['DevOps Engineer', 'Security']],
        ['Software Engineer | Aspiring Data Scientist', ['Software Developer']],
        ['Senior Android Developer', ['Mobile Developer']],
        ['Game Developer', ['Game Developer']],
        ['Data Scientist', ['Data Scientist']],
        ['Data Analyst', ['Data Analyst']],
        ['Data Engineer', ['Data Engineer']],
        ['Machine Learning Engineer', ['Machine Learning Engineer']],
        ['DevOps Engineer', ['DevOps Engineer']],
        ['Cloud Engineer', ['Cloud Engineer']],
        ['Blockchain Developer', ['Blockchain / Web3 Developer']],
        ['Web3 Engineer', ['Blockchain / Web3 Developer']],
        ['Smart Contract Developer', ['Blockchain / Web3 Developer']],
        ['Cloud Architect', ['Solutions Architect']],
        ['Solutions Architect', ['Solutions Architect']],
        ['Engineering Manager', ['Engineering Manager']],
        ['Product Manager', ['Product Manager']],
        ['Technical Writer', ['Technical Writer']],
        ['Aspiring Product Manager', ['Other roles']],
        ['Project Manager', ['Other roles']],
        [
            'DevOps Engineer | Cloud Engineer',
            ['Cloud Engineer', 'DevOps Engineer'],
        ],
        ['QA Engineer', ['QA / Test Engineer']],
        ['Security Analyst', ['Security']],
        ['Web Developer', ['Web Developer']],
        ['Web Dev', ['Web Developer']],
        ['Junior web dev | Researcher', ['Web Developer']],
        ['WEBMASTER, WEB DEV', ['Web Developer']],
        ['WordPress Dev', ['Web Developer']],
        ['Shopify Dev', ['Web Developer']],
        ['Mobile Dev', ['Mobile Developer']],
        ['Android Dev', ['Mobile Developer']],
        ['iOS Dev', ['Mobile Developer']],
        ['Ios Swift Developer', ['Mobile Developer']],
        ['Swift Developer', ['Other roles']],
        ['React Native Dev', ['Mobile Developer']],
        ['Flutter Dev', ['Mobile Developer']],
        ['Mobile App Dev', ['Mobile Developer']],
        ['Front-End Web Dev', ['Frontend Developer', 'Web Developer']],
        ['Full-Stack Web Dev', ['Full Stack Developer', 'Web Developer']],
        [
            'Full Stack Web Developer & iOS Dev',
            ['Full Stack Developer', 'Mobile Developer', 'Web Developer'],
        ],
        ['Graphic designer | Junior web dev', ['Designer', 'Web Developer']],
        ['Web Development', ['Other roles']],
        ['Mobile Development', ['Other roles']],
        ['Aspiring Web Dev', ['Other roles']],
        ['UI/UX Designer', ['Designer']],
        ['Frontend Designer', ['Other roles']],
        ['Student', ['Other roles']],
        ['Developer at Frontend Company', ['Other roles']],
    ])('maps %s to explicit filter families', (title, expected) => {
        const profiles = [profile('1', 'Developer', [], 'Canada', title)]
        expect(getJobTitleOptions(profiles)).toEqual(expected)
        for (const role of expected) {
            expect(
                filterProfiles(profiles, {
                    ...emptyCriteria,
                    jobTitles: [role],
                })
            ).toEqual(profiles)
        }
    })

    test('groups role spelling variants without merging distinct titles or changing profiles', () => {
        const titles = [
            'Backend Developer',
            ' back-end  developer ',
            'BACK END DEVELOPER',
            'Fullstack Developer',
            'Full-Stack Developer',
            'full stack developer',
            'Senior Backend Developer',
            'Backend Developer / Frontend Developer',
            'Software Engineer',
            '',
            '   ',
            undefined,
        ]
        const profiles = titles.map((title, index) =>
            profile(String(index), 'Developer', [], 'Canada', title)
        )
        expect(getJobTitleOptions(profiles)).toEqual([
            'Backend Developer',
            'Frontend Developer',
            'Full Stack Developer',
            'Software Developer',
            'Other roles',
        ])
        expect(
            filterProfiles(profiles, {
                ...emptyCriteria,
                jobTitles: ['BACKEND DEVELOPER', 'Full Stack Developer'],
            }).map((person) => person.id)
        ).toEqual(['0', '1', '2', '3', '4', '5', '6', '7'])
        expect(profiles.map((person) => person.jobTitle)).toEqual(titles)
    })
})
describe('search index compatibility', () => {
    test('rebuilds the index when profile data changes but IDs remain the same', () => {
        const profiles = [
            profile('1', 'Rahul Sharma', [], 'India', 'Software Developer'),
        ]

        const staleIndex = {
            alex: ['1'],
            morgan: ['1'],
        }

        expect(
            filterProfiles(
                profiles,
                { ...emptyCriteria, search: 'Rahul' },
                staleIndex
            )
        ).toEqual(profiles)
    })
    test('rebuilds the cached index when profile data uses a new array reference', () => {
        const profiles = [
            profile('1', 'Alex Morgan', [], 'Canada', 'Software Developer'),
        ]
        const staleIndex = {
            alex: ['1'],
            morgan: ['1'],
        }

        filterProfiles(
            profiles,
            { ...emptyCriteria, search: 'Alex' },
            staleIndex
        )

        const updatedProfiles = [{ ...profiles[0], name: 'Rahul Sharma' }]

        expect(
            filterProfiles(
                updatedProfiles,
                { ...emptyCriteria, search: 'Rahul' },
                staleIndex
            )
        ).toEqual(updatedProfiles)
    })

    test('reuses searchable tokens for repeated filtering of same array reference', () => {
        const person = profile('1', 'Alex Morgan', [], 'Canada', 'Developer')
        let nameReads = 0
        Object.defineProperty(person, 'name', {
            get() {
                nameReads++
                return 'Alex Morgan'
            },
        })
        const profiles = [person]
        const searchIndex = buildSearchIndex([
            {
                id: '1',
                name: 'Alex Morgan',
                jobTitle: 'Developer',
                location: { country: 'Canada' },
            },
        ])

        expect(
            filterProfiles(
                profiles,
                { ...emptyCriteria, search: 'Alex' },
                searchIndex
            )
        ).toEqual(profiles)
        const readsAfterFirstSearch = nameReads

        expect(
            filterProfiles(
                profiles,
                { ...emptyCriteria, search: 'Morgan' },
                searchIndex
            )
        ).toEqual(profiles)
        expect(nameReads).toBe(readsAfterFirstSearch)
    })
    test('returns no matches when a profile has no searchable tokens', () => {
        const profiles = [profile('1', '', [], '', '')]

        const emptyIndex = {}

        expect(
            filterProfiles(
                profiles,
                { ...emptyCriteria, search: 'anything' },
                emptyIndex
            )
        ).toEqual([])
    })
})

describe('search matching edge cases', () => {
    test('finds non-Latin profile names', () => {
        const profiles = [
            profile('ru', 'Иван Петров', [], 'Russia', 'Developer'),
            profile('en', 'Alex Morgan', [], 'Canada', 'Developer'),
        ]

        expect(
            filterProfiles(profiles, {
                ...emptyCriteria,
                search: 'Иван',
            })
        ).toEqual([profiles[0]])
    })

    test.each(['---', '...'])(
        'returns no profiles for tokenless query %s',
        (search) => {
            const profiles = [
                profile('1', 'Alex Morgan', [], 'Canada', 'Developer'),
            ]

            expect(
                filterProfiles(profiles, { ...emptyCriteria, search })
            ).toEqual([])
        }
    )
})

describe('partial and multiword search', () => {
    const profiles = [
        profile('alex', 'Alex Morgan', [], 'Canada', 'Frontend Engineer'),
        profile('alexia', 'Alexia Chen', [], 'Canada', 'Backend Developer'),
        profile('morgan', 'Morgan Lee', [], 'Canada', 'Frontend Engineer'),
    ]

    test('matches partial tokens', () => {
        expect(
            filterProfiles(profiles, { ...emptyCriteria, search: 'lex' }).map(
                (person) => person.id
            )
        ).toEqual(['alex', 'alexia'])
    })

    test('requires every multiword token on same profile regardless of order', () => {
        const forward = filterProfiles(profiles, {
            ...emptyCriteria,
            search: 'lex front',
        })
        const reversed = filterProfiles(profiles, {
            ...emptyCriteria,
            search: 'front lex',
        })

        expect(forward.map((person) => person.id)).toEqual(['alex'])
        expect(reversed.map((person) => person.id)).toEqual(['alex'])
    })
})

describe('text search', () => {
    const searchable: Person[] = [
        {
            id: '1',
            name: 'Ada Lovelace',
            jobTitle: 'Frontend Developer',
            location: {
                city: 'London',
                state: 'Greater London',
                country: 'United Kingdom',
            },
            links: {},
        },
        {
            id: '2',
            name: 'Grace Hopper',
            jobTitle: 'Project Manager',
            email: 'grace@example.org',
            skills: ['Rust'],
            location: {
                city: 'Arlington',
                state: 'Virginia',
                country: 'United States',
            },
            links: { github: 'gracehopper' },
        },
        {
            id: '3',
            name: 'Linus C++',
            location: { country: 'Finland' },
            links: {},
        },
        {
            id: '4',
            name: 'Dot Net Dev',
            jobTitle: 'Engineer.',
            location: { city: 'Paris' },
            links: {},
        },
    ]
    const search = (text: string) =>
        filterProfiles(searchable, { ...emptyCriteria, search: text }).map(
            (person) => person.id
        )

    test.each<[string, string[]]>([
        ['hopper', ['2']],
        ['frontend', ['1']],
        ['arlington', ['2']],
        ['virginia', ['2']],
        ['finland', ['3']],
    ])('matches %j in a searched field', (text, ids) => {
        expect(search(text)).toEqual(ids)
    })

    test('ignores case', () => {
        expect(search('ADA LoVeLaCe')).toEqual(['1'])
        expect(search('FINLAND')).toEqual(['3'])
    })

    test('requires every term to match, across different fields', () => {
        expect(search('ada london')).toEqual(['1'])
        expect(search('frontend united')).toEqual(['1'])
        expect(search('grace virginia')).toEqual(['2'])
        expect(search('ada arlington')).toEqual([])
        expect(search('ada grace')).toEqual([])
    })

    test('splits terms on any whitespace and ignores surrounding whitespace', () => {
        expect(search('  ada \t  lovelace  ')).toEqual(['1'])
        expect(search('ada\tlondon')).toEqual(['1'])
    })

    test('returns everyone for an empty or whitespace-only search', () => {
        expect(search('')).toEqual(['1', '2', '3', '4'])
        expect(search('   ')).toEqual(['1', '2', '3', '4'])
    })

    test('ignores ordinary punctuation and never interprets regular expression syntax', () => {
        expect(search('^ada')).toEqual(search('ada'))
        expect(search('.')).toEqual([])
        expect(search('(')).toEqual([])
    })

    test('preserves programming language symbols in search queries', () => {
        expect(search('c++')).toEqual(['3'])
        expect(search('C++')).toEqual(['3'])
        expect(search('c#')).toEqual([])
        expect(search('+++')).toEqual([])
        expect(search('###')).toEqual([])
    })

    test('does not search skills, email or links', () => {
        expect(search('rust')).toEqual([])
        expect(search('example')).toEqual([])
        expect(search('gracehopper')).toEqual([])
    })

    test('tolerates missing job titles and location fields', () => {
        expect(search('linus')).toEqual(['3'])
        expect(search('linus finland')).toEqual(['3'])
        expect(search('paris')).toEqual(['4'])
    })
})

describe('programming language search', () => {
    const profiles = [
        profile('1', 'Alex', [], 'Canada', 'C Developer'),
        profile('2', 'Jordan', [], 'Canada', 'C++ Developer'),
        profile('3', 'Taylor', [], 'Canada', 'C# Developer'),
        profile('4', 'Morgan', [], 'Canada', 'F# Developer'),
    ]

    const search = (text: string) =>
        filterProfiles(profiles, { ...emptyCriteria, search: text }).map(
            (person) => person.id
        )

    test.each([
        ['C++', '2'],
        ['c++ developer', '2'],
        ['C#', '3'],
        ['c# developer', '3'],
        ['F#', '4'],
    ])('matches %s without unrelated profiles', (query, id) => {
        expect(search(query)).toEqual([id])
    })

    test('preserves partial text matching', () => {
        expect(search('dev')).toEqual(['1', '2', '3', '4'])
    })
})

describe('compound job title search', () => {
    const profiles = [
        profile('1', 'Alex', [], 'Canada', 'Frontend Developer'),
        profile('2', 'Jordan', [], 'Canada', 'Front End Developer'),
        profile('3', 'Taylor', [], 'Canada', 'Front-End Developer'),
        profile('4', 'Morgan', [], 'Canada', 'Back End Engineer'),
        profile('5', 'Sam', [], 'Canada', 'Back-End Developer'),
        profile('6', 'Jamie', [], 'Canada', 'Full Stack Developer'),
        profile('7', 'Chris', [], 'Canada', 'Full-Stack Engineer'),
        profile('8', 'Robin', [], 'Canada', 'Data Analyst'),
    ]

    const search = (text: string) =>
        filterProfiles(profiles, {
            ...emptyCriteria,
            search: text,
        }).map((person) => person.id)

    test.each([
        'frontend',
        'front end',
        'front-end',
        'FRONTEND',
        'Frontend Developer',
    ])('matches equivalent frontend titles for %s', (query) => {
        expect(search(query)).toEqual(['1', '2', '3'])
    })

    test.each(['backend', 'back end', 'back-end'])(
        'matches equivalent backend titles for %s',
        (query) => {
            expect(search(query)).toEqual(['4', '5'])
        }
    )

    test.each(['fullstack', 'full stack', 'full-stack'])(
        'matches equivalent full stack titles for %s',
        (query) => {
            expect(search(query)).toEqual(['6', '7'])
        }
    )

    test('combines compound job titles with developer names', () => {
        expect(search('Jordan Frontend Developer')).toEqual(['2'])
    })

    test('preserves partial job title searches', () => {
        expect(search('front')).toEqual(['1', '2', '3'])
    })

    test('excludes unrelated job titles', () => {
        expect(search('frontend analyst')).toEqual([])
    })
})
