'use strict';
const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

const CLEAN = {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'blockquote', 'em', 'strong', 'del', 'a', 'ul', 'ol', 'li',
    'img', 'figure', 'figcaption', 'code', 'pre', 'sup', 'sub', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'title', 'loading'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    h1: 'h2',
    a: (tag, attribs) => {
      const ext = /^https?:/i.test(attribs.href || '');
      return { tagName: 'a', attribs: ext ? { ...attribs, rel: 'noopener noreferrer', target: '_blank' } : attribs };
    },
    img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
  },
};

/** Markdown to safe HTML. Poems keep every line break the writer typed. */
function render(md, kind) {
  const html = marked.parse(String(md || ''), { gfm: true, breaks: kind === 'poem' || kind === 'fragment' });
  return sanitizeHtml(html, CLEAN);
}

const plain = (md) =>
  sanitizeHtml(marked.parse(String(md || '')), { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();

function excerptOf(post, len = 190) {
  if (post.excerpt) return post.excerpt;
  const t = plain(post.body);
  if (t.length <= len) return t;
  return t.slice(0, t.lastIndexOf(' ', len)).replace(/[,;:.\s]+$/, '') + '��';
}

const readingMinutes = (md) => Math.max(1, Math.round(plain(md).split(' ').length / 210));

function slugify(s) {
  return String(s || '').normalize('NFKD').replace(/[?-?]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'untitled';
}

const tagsOf = (s) => [...new Set(String(s || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12);

module.exports = { render, plain, excerptOf, readingMinutes, slugify, tagsOf };
