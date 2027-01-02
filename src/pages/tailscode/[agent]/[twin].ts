import type { APIRoute, GetStaticPaths } from 'astro';
import { landingApps, type LandingApp } from '@data/landing';
import { agentPages } from '@data/tailscode-agents';
import { markdownHeaders } from '../../../lib/llms-site';
import { MARKDOWN_TWIN, agentMarkdown, agentsMarkdown } from '@utils/llms';

export const prerender = true;

const app = landingApps.find(({ slug }) => slug === 'tailscode') as LandingApp;

export const getStaticPaths = (() =>
  [
    { agent: 'agents', markdown: agentsMarkdown(agentPages, app) },
    ...agentPages.map((page) => ({ agent: page.slug, markdown: agentMarkdown(page, app) })),
  ].map(({ agent, markdown }) => ({
    params: { agent, twin: MARKDOWN_TWIN },
    props: { markdown },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(props.markdown as string, { headers: markdownHeaders });
