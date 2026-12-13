import { collections, index } from './wave4-copy.json';

export type CollectionSlug = keyof typeof collections;
export const collectionSlugs = Object.keys(collections) as CollectionSlug[];
export const collectionPath = (slug: CollectionSlug) => `${index.path}${slug}/`;
