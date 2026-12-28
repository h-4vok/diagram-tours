import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

import { readOnlyEntry } from "$lib/tour-home";
import { createTourHref } from "$lib/tour-href";

export const prerender = Boolean(process.env.DIAGRAM_TOUR_STATIC_OUT);

export const load: PageServerLoad = async ({ parent }) => {
  const { collection } = await parent();
  const onlyEntry = process.env.DIAGRAM_TOUR_STATIC_OUT ? null : readOnlyEntry(collection.entries);

  if (onlyEntry !== null) {
    throw redirect(307, createTourHref(onlyEntry.slug));
  }

  return {};
};
