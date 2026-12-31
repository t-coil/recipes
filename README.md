# Recipes

A searchable recipe index for GitHub Pages. GitHub builds it with Jekyll on every push.

## First-time setup

1. Push these files to the `main` branch, with `_config.yml` at the top level of the repo.
2. In the repo, go to Settings > Pages. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`.
3. After a minute or two the site is at `https://<username>.github.io/<repo>/`.

## Add a recipe

Copy `_template.md` into `_recipes/`, rename it (the file name becomes the URL), fill it in and push.

| Field | Notes |
| --- | --- |
| `title` | Required. Put it in quotes if it contains a colon. |
| `status` | `to try` puts it under Recipes to Try. `tried` moves it to Tried and True. If left out, it counts as `to try`. |
| `book`, `page` | Where the recipe came from. |
| `serves` | Number or text. |
| `time` | Total minutes, number only. Used by the time filter. |
| `diet`, `course`, `cuisine`, `tags` | Lists, like `[vegan, gluten-free]`. New values become filters automatically, so spell them the same way each time. |
| `image` | File name of a photo in `images/`, like `romesco.jpg`. Leave blank for no photo. |

Keep the `## Ingredients`, `## Method` and `## My notes` headings as they are, because the layout looks for them. Use `###` for groups inside the ingredients.

## Recipe size buttons

The ½×, 1×, 2× and 3× buttons scale the numbers in the ingredients list, so write amounts as digits ("1 onion", not "one onion"). Pack sizes like "2 x 400g tins" keep their size and only the count changes. Amounts written in the method don't scale.

## Notes

Anything under `## My notes` appears in its own box, separate from the recipe, and is searchable. The box is hidden while the section is empty. Keep it as the last section.

## Photos

Put them in `images/` as JPG, PNG or WebP. Convert iPhone HEIC photos to JPG first, and resize to about 1600px wide so pages load quickly. The site is public, so remove location data from phone photos before you push them.

## Preview locally (optional)

With Ruby installed: `gem install jekyll`, then `jekyll serve` in this folder.
