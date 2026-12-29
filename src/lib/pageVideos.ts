/** Videos fixed in the pages (Home reel, films, client videos). /admin hides them by id (pf_settings/site.hiddenVideos); nothing is hidden by default. */
export const shown = <T extends { id: string }>(list: T[], hidden?: string[]): T[] => (hidden?.length ? list.filter((x) => !hidden.includes(x.id)) : list)
