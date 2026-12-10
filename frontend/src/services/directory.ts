import {
  parseWithSchema,
  programTopicListSchema,
  searchResultsSchema,
  type ProgramTopic,
  type SearchResults,
} from '@directory/shared'
import { programTopics } from '@/content/programTopics'

/**
 * The one place the UI gets directory data from.
 *
 * Until the directory API exists, it serves the interim content in
 * content/programTopics.ts, validated with the same shared schemas the API will
 * use. When the API lands, these functions become `apiGet(path, schema)` calls
 * (see apiFetch.ts) and no component changes.
 */
export function getProgramTopics(): Promise<ProgramTopic[]> {
  // Async like the API call it stands in for; a schema failure still rejects.
  return Promise.resolve().then(() =>
    parseWithSchema(programTopicListSchema, programTopics, 'Program topics'),
  )
}

/**
 * Case-insensitive match on a program's name and description and its topic's
 * title, as the mock-up does. Ministries and people join the results once the
 * data model defines them.
 */
export async function searchDirectory(query: string): Promise<SearchResults> {
  const q = query.trim().toLowerCase()
  const topics = await getProgramTopics()
  const programs = topics.flatMap((topic) =>
    topic.programs.filter((program) =>
      `${program.name} ${program.description} ${topic.title}`.toLowerCase().includes(q),
    ),
  )
  return parseWithSchema(searchResultsSchema, { query: query.trim(), programs }, 'Search results')
}
