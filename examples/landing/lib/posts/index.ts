import { post as tokenEfficiency } from './token-efficiency';
import { post as llmAccuracy } from './llm-accuracy';
import { post as agentSafety } from './agent-safety';
import type { Post } from './types';

export const posts: Post[] = [tokenEfficiency, llmAccuracy, agentSafety].sort((a, b) => b.date.localeCompare(a.date));
export const getPost = (slug: string) => posts.find((p) => p.slug === slug);
