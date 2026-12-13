import { post as tokenEfficiency } from './token-efficiency';
import { post as llmAccuracy } from './llm-accuracy';
import { post as agentSafety } from './agent-safety';
import { post as readableByChatgpt } from './readable-by-chatgpt';
import { post as llmsTxtVsMcp } from './llms-txt-vs-mcp';
import { post as agentsActSafely } from './agents-act-safely';
import type { Post } from './types';

export const posts: Post[] = [tokenEfficiency, llmAccuracy, agentSafety, readableByChatgpt, llmsTxtVsMcp, agentsActSafely].sort((a, b) => b.date.localeCompare(a.date));
export const getPost = (slug: string) => posts.find((p) => p.slug === slug);
