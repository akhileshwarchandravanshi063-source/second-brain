// Link entity schema (for reference) and simple helpers
export const LinkSchema = {
  name: 'Link',
  type: 'object',
  properties: {
    url: { type: 'string', format: 'uri', description: 'The URL of the link' },
    title: { type: 'string', description: 'Title of the content' },
    summary: { type: 'string', description: 'AI-generated summary of the content' },
    tags: { type: 'array', items: { type: 'string' }, description: 'AI-generated tags for categorization' },
    notes: { type: 'string', description: "User's personal notes" },
  },
  required: ['url'],
}

export function normalizeLink(input) {
  return {
    url: input.url,
    title: input.title ?? '',
    summary: input.summary ?? '',
    tags: input.tags ?? [],
    notes: input.notes ?? '',
  }
}

export default LinkSchema