export const TweetSchema = {
  name: 'Tweet',
  type: 'object',
  properties: {
    text: { type: 'string', description: 'The tweet text content' },
    author: { type: 'string', description: 'Tweet author name' },
    tweet_date: { type: 'string', format: 'date', description: 'Date the tweet was posted' },
    tweet_url: { type: 'string', description: 'Link to original tweet' },
    category: { type: 'string', description: 'AI-generated category' },
    tags: { type: 'array', items: { type: 'string' }, description: 'AI-generated tags' },
    notes: { type: 'string', description: "User's personal notes" },
  },
  required: ['text'],
}

export function normalizeTweet(input) {
  return {
    text: input.text,
    author: input.author ?? '',
    tweet_date: input.tweet_date ?? '',
    tweet_url: input.tweet_url ?? '',
    category: input.category ?? '',
    tags: input.tags ?? [],
    notes: input.notes ?? '',
  }
}

export default TweetSchema