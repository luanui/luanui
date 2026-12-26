/// <reference types="vite/client" />

/** Address of a page of the site, such as `/luanui/date-input/`. The overview has no name. */
export const pathOf = (page = ''): string =>
  page ? `${import.meta.env.BASE_URL}${page}/` : import.meta.env.BASE_URL;
