// Cheerio 1.x still imports the domhandler predicates removed in domutils 4.
// All traversal, text and subset algorithms come from the patched upstream.
export * from 'domutils-patched';
export { isTag, isCDATA, isText, isComment, isDocument, isDirective, hasChildren } from 'domhandler';
