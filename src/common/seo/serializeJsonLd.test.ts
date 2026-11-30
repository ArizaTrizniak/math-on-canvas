import { describe, it, expect } from 'vitest'
import { serializeJsonLd } from './serializeJsonLd'

const LINE_SEPARATOR = String.fromCharCode(0x2028)
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029)

describe('serializeJsonLd', () => {
    // Regression: a catalog title with "</script>" closed the JSON-LD element,
    // and the markup after it ran in the page.
    it('leaves no way to close the script element from inside a value', () => {
        const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' })

        expect(out).not.toContain('<')
        expect(out).not.toContain('>')
        expect(out.toLowerCase()).not.toContain('</script')
    })

    it('escapes "<!--", which changes how the HTML parser reads the rest of the script', () => {
        expect(serializeJsonLd({ name: '<!-- <script>' })).not.toContain('<!--')
    })

    it('escapes "&" and the line and paragraph separators', () => {
        const out = serializeJsonLd({ name: `a & b${LINE_SEPARATOR}c${PARAGRAPH_SEPARATOR}d` })

        expect(out).toBe('{"name":"a ' + '\\u0026' + ' b' + '\\u2028' + 'c' + '\\u2029' + 'd"}')
    })

    it('parses back to the same data', () => {
        const data = {
            '@type': 'CreativeWork',
            name: 'x < y && y > z </script>',
            nested: [{ description: `<!-- note -->${LINE_SEPARATOR}` }],
        }

        expect(JSON.parse(serializeJsonLd(data))).toEqual(data)
    })

    it('does not change data without special characters', () => {
        const data = { '@context': 'https://schema.org', name: 'Pythagorean theorem', position: 1 }

        expect(serializeJsonLd(data)).toBe(JSON.stringify(data))
    })
})
