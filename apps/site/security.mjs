// GitHub Pages controls the response headers. Meta policies constrain resources
// and referrers within the document.
export const sitePolicy =
	"default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'";
export const securityMeta = `<meta http-equiv="Content-Security-Policy" content="${sitePolicy}" /><meta name="referrer" content="no-referrer" />`;

export function checkDocumentSecurity(html) {
	const prefix =
		/^\s*<!doctype html>\s*<html\b[^>]*>\s*<head>\s*<meta charset="utf-8"\s*\/>\s*<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/>\s*<meta\s+name="referrer"\s+content="no-referrer"\s*\/>/i.exec(
			html,
		);
	if (prefix?.[1] !== sitePolicy)
		throw new Error('The charset, resource policy and referrer policy must start the head.');
	const remaining = html.slice(prefix[0].length).replace(/<!--[\s\S]*?-->/g, '');
	if (/<meta\b[^>]*\sname\s*=\s*(?:"referrer"|'referrer'|referrer(?=[\s/>]))/i.test(remaining))
		throw new Error('Static pages must declare exactly one referrer policy.');
}
