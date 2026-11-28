import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {checkDocumentSecurity, securityMeta} from './security.mjs';

const document = head =>
	`<!doctype html><html lang="en"><head><meta charset="utf-8" />${head}</head></html>`;

test('the shipped landing page restricts resources before loading any', async () => {
	checkDocumentSecurity(await readFile(new URL('./index.html', import.meta.url), 'utf8'));
});

test('built pages require live, early document policies and a single referrer declaration', () => {
	const link = '<link rel="stylesheet" href="style.css">';
	assert.throws(() => checkDocumentSecurity(document(link)));
	assert.throws(() => checkDocumentSecurity(document(link + securityMeta)));
	assert.throws(() => checkDocumentSecurity(document(`<!--${securityMeta}-->`)));
	assert.throws(() =>
		checkDocumentSecurity(document(securityMeta.replace("default-src 'none'", 'default-src *'))),
	);
	assert.throws(() =>
		checkDocumentSecurity(
			document(securityMeta.replace('content="no-referrer"', 'content="unsafe-url"')),
		),
	);
	assert.throws(() =>
		checkDocumentSecurity(document(`${securityMeta}<meta content="unsafe-url" name='referrer'>`)),
	);
	checkDocumentSecurity(document(securityMeta + link));
});
