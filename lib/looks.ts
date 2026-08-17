/**
 * The gallery's content layer.
 *
 * Each collection maps 1:1 to a folder under `public/looks/<id>/`, and its
 * images are named `<id><n>.png`. To add a look, drop the file in the folder
 * and bump `count` — nothing else needs to change.
 */

import palette from "./palette.json";

export type Look = {
  id: string;
  name: string;
  image: string;
  /** Card ground, sampled from the image by scripts/palette.py. */
  tint: string;
};

export type Collection = {
  id: string;
  /** Rail label and the oversized word behind the looks. */
  label: string;
  count: number;
  looks: Look[];
};

/**
 * Cutouts (background removed via scripts/removebg.py) live alongside the
 * originals. Point this at "looks" to fall back to the untouched photographs.
 */
const IMAGE_DIR = "looks-cutout";

const tints = palette as Record<string, string>;

/** Turns "summer" + 8 into eight `/<IMAGE_DIR>/summer/summerN.png` entries. */
function buildLooks(id: string, count: number, caption: string): Look[] {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1;
    return {
      id: `${id}-${n}`,
      name: `${caption} ${String(n).padStart(2, "0")}`,
      image: `/${IMAGE_DIR}/${id}/${id}${n}.png`,
      // Falls back to the gallery ground if the palette hasn't been regenerated
      // after adding an image.
      tint: tints[`${id}/${id}${n}`] ?? "#e4e0da",
    };
  });
}

export const collections: Collection[] = [
  {
    id: "summer",
    label: "Summer",
    count: 8,
    looks: buildLooks("summer", 8, "Summer"),
  },
  {
    id: "food",
    label: "Food",
    count: 8,
    looks: buildLooks("food", 8, "Food"),
  },
  {
    id: "snacks",
    label: "Snacks",
    count: 8,
    looks: buildLooks("snacks", 8, "Snacks"),
  },
];

export const stats = [
  { key: "comments", value: 238 },
  { key: "likes", value: 625 },
  { key: "views", value: 917 },
] as const;
