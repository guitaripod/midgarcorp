import type { APIRoute } from 'astro';
import ratings from '@data/ratings.json';

export const prerender = true;

/// The ratings this deploy shows, which the next build falls back to when it cannot reach the service.
export const GET: APIRoute = () =>
  new Response(JSON.stringify(ratings), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
