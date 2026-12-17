import { describe, it, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { proxy, config } from './proxy'

const ORIGIN = 'https://www.math-on-canvas.com'
const SLUG = 'heron-s-formula-9e736839-ea8f-4b9f-8861-65fd1cb5be9d'

function request(path: string, headers: Record<string, string> = {}): NextRequest {
    return new NextRequest(`${ORIGIN}${path}`, { headers })
}

async function expectRedirect(path: string, location: string, headers: Record<string, string> = {}) {
    const response = await proxy(request(path, headers))
    expect(response.status).toBe(308)
    expect(response.headers.get('location')).toBe(`${ORIGIN}${location}`)
    expect(response.headers.get('cache-control')).toBe('no-store')
}

async function expectPassThrough(path: string) {
    const response = await proxy(request(path))
    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('x-middleware-next')).toBe('1')
}

describe('proxy: redirect of section paths without a language prefix', () => {
    it.each([
        ['/catalog', '/en/catalog'],
        [`/catalog/${SLUG}`, `/en/catalog/${SLUG}`],
        ['/catalog/category/official-template', '/en/catalog/category/official-template'],
        ['/catalog/tag/geometry', '/en/catalog/tag/geometry'],
        ['/pricing', '/en/pricing'],
        ['/refund', '/en/refund'],
        ['/terms', '/en/terms'],
        ['/privacy', '/en/privacy'],
    ])('%s -> 308 %s when there is no lang cookie', async (path, location) => {
        await expectRedirect(path, location)
    })

    it('takes the language from the lang cookie', async () => {
        await expectRedirect(`/catalog/${SLUG}`, `/ru/catalog/${SLUG}`, { cookie: 'lang=ru' })
    })

    it('takes the language from Accept-Language when there is no cookie', async () => {
        await expectRedirect('/pricing', '/de/pricing', { 'accept-language': 'de-DE,de;q=0.9' })
    })

    it('keeps the query string', async () => {
        await expectRedirect('/catalog?subject=geometry&page=2', '/en/catalog?subject=geometry&page=2')
    })
})

describe('proxy: paths that pass through without a redirect', () => {
    it.each([
        '/editor?doc=x',
        '/editor/index.html',
        '/docs',
        '/wp-admin/install.php',
        '/en/catalog',
        `/ru/catalog/${SLUG}`,
        '/catalogue',
        '/pricing/annual',
        // In local dev with STAGING_API_PROXY these are same-origin calls to the
        // documents API, rewritten to staging after the proxy has run.
        '/catalog/documents',
        '/catalog/documents/abc/views',
    ])('%s', async (path) => {
        await expectPassThrough(path)
    })
})

describe('proxy matcher', () => {
    it.each([
        '/assets/index-abc123.js',
        '/_next/static/chunks/main.js',
        '/api/health',
    ])('does not run the proxy for %s', (url) => {
        expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false)
    })

    it.each(['/catalog', `/catalog/${SLUG}`, '/pricing', '/refund', '/terms', '/privacy', '/editor'])('runs the proxy for %s', (url) => {
        expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true)
    })
})
