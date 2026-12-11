import { absoluteUrl } from './urls';

export type SchemaLink = { name: string; path: string };

export function itemList(links: readonly SchemaLink[], name?: string) {
  return {
    '@type': 'ItemList',
    name,
    itemListElement: links.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      url: absoluteUrl(path),
    })),
  };
}

export function breadcrumbList(section: SchemaLink, page: SchemaLink) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [section, page].map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}
