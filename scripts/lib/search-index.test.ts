import { describe, expect, test } from 'vitest'
import { buildSearchIndex, tokenizeSearchText } from './search-index.ts'

const persons = [
    {
        id: 'profile-2',
        name: 'Alex Morgan',
        jobTitle: 'Frontend Engineer',
        location: {
            city: 'New York',
            state: 'NY',
            country: 'United States',
        },
        email: 'private@example.com',
        links: { github: 'https://github.com/private' },
    },
    {
        id: 'profile-1',
        name: 'Morgan Lee',
        jobTitle: 'Backend Developer',
        location: { city: 'Toronto', country: 'Canada' },
    },
]

describe('buildSearchIndex', () => {
    test('tokenizes search text with shared case and diacritic normalization', () => {
        expect(tokenizeSearchText('Frontend, Crème!')).toEqual([
            'frontend',
            'creme',
        ])
    })
    test('preserves programming language symbols during tokenization', () => {
        expect(tokenizeSearchText('C++ C# F# Developer')).toEqual([
            'c++',
            'c#',
            'f#',
            'developer',
        ])
    })

    test('ignores standalone programming language symbols', () => {
        expect(tokenizeSearchText('+++ ###')).toEqual([])
    })

    test('continues splitting ordinary punctuation', () => {
        expect(tokenizeSearchText('React+Node, Front-end')).toEqual([
            'react',
            'node',
            'front',
            'end',
        ])
    })

    test('indexes programming language titles separately', () => {
        const index = buildSearchIndex([
            { id: '1', jobTitle: 'C Developer' },
            { id: '2', jobTitle: 'C++ Developer' },
            { id: '3', jobTitle: 'C# Developer' },
        ])
        expect(index['c']).toEqual(['1'])
        expect(index['c++']).toEqual(['2'])
        expect(index['c#']).toEqual(['3'])
    })

    test('indexes searchable fields against profile IDs', () => {
        const index = buildSearchIndex(persons)
        expect(index.alex).toEqual(['profile-2'])
        expect(index.frontend).toEqual(['profile-2'])
        expect(index.new).toEqual(['profile-2'])
        expect(index.canada).toEqual(['profile-1'])
    })
    test('indexes each token once per profile', () => {
        const index = buildSearchIndex([
            {
                id: 'profile-1',
                name: 'Alex Alex',
                location: { city: 'Alex' },
            },
        ])
        expect(index.alex).toEqual(['profile-1'])
    })
    test('does not index email addresses or profile links', () => {
        const index = buildSearchIndex(persons)

        expect(index.private).toBeUndefined()
        expect(index.example).toBeUndefined()
        expect(index.github).toBeUndefined()
    })
    test('handles missing optional fields', () => {
        expect(
            buildSearchIndex([
                { id: 'profile-1', name: 'Taylor', location: {} },
            ])
        ).toEqual({ taylor: ['profile-1'] })
    })
    test('returns deterministic sorted tokens and IDs', () => {
        const index = buildSearchIndex([
            { id: 'z', name: 'React Developer' },
            { id: 'a', name: 'React Engineer' },
        ])
        expect(Object.keys(index)).toEqual([...Object.keys(index)].sort())
        expect(index.react).toEqual(['a', 'z'])
    })
    test('returns an empty index for no profiles', () => {
        expect(buildSearchIndex([])).toEqual({})
    })
})

describe('Unicode search tokens', () => {
    test('indexes non-Latin letters', () => {
        expect(
            buildSearchIndex([{ id: 'profile-ru', name: 'Иван Петров' }])
        ).toEqual({
            иван: ['profile-ru'],
            петров: ['profile-ru'],
        })
    })
})

describe('compound job title indexing', () => {
    test.each([
        ['Front End Developer', 'frontend'],
        ['Front-End Developer', 'frontend'],
        ['Back End Engineer', 'backend'],
        ['Back-End Developer', 'backend'],
        ['Full Stack Developer', 'fullstack'],
        ['Full-Stack Engineer', 'fullstack'],
        ['FRONT END Developer', 'frontend'],
        ['Full   Stack Developer', 'fullstack'],
    ])('indexes %s with the compound token %s', (jobTitle, token) => {
        const index = buildSearchIndex([{ id: '1', jobTitle }])

        expect(index[token]).toEqual(['1'])
    })

    test('preserves individual job title tokens', () => {
        const index = buildSearchIndex([
            { id: '1', jobTitle: 'Front-End Developer' },
        ])

        expect(index.front).toEqual(['1'])
        expect(index.end).toEqual(['1'])
        expect(index.developer).toEqual(['1'])
        expect(index.frontend).toEqual(['1'])
    })

    test('does not create compound aliases from names or locations', () => {
        const index = buildSearchIndex([
            {
                id: '1',
                name: 'Front End',
                location: { city: 'Full Stack' },
            },
        ])

        expect(index.frontend).toBeUndefined()
        expect(index.fullstack).toBeUndefined()
    })

    test('does not combine unrelated job title words', () => {
        const index = buildSearchIndex([
            { id: '1', jobTitle: 'Front Office End User Support' },
        ])

        expect(index.frontend).toBeUndefined()
    })
})
