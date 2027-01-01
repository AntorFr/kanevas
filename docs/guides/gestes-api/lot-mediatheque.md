# Screen gestures — Media library

Files, their place in the sections and the illustrations. A script addresses a file by the key its import gave it: a file added on a screen has none. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/fichiers` | upload a file (library, section, illustration or portrait) | missing | a character's portrait cannot be set; a library file is uploaded by `PUT /api/v1/univers/:id/fichiers/:cle`, then joined or made the illustration by its key |
| `PATCH /api/univers/:id/fichiers/:fid` | rename a file or change who sees it | missing | `PUT /api/v1/univers/:id/fichiers/:cle` needs the bytes again and reaches only a file that has a key |
| `DELETE /api/univers/:id/fichiers/:fid` | delete a file | door | API `DELETE /api/v1/univers/:id/fichiers/:cle` — `:cle` also takes the id of a file |
| `POST /api/univers/:id/fiches/:fid/sections/:sid/fichiers` | join a file of the library to a section | missing | the `fichiers` of `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle` names keys: a file added on a screen has none |
| `DELETE /api/univers/:id/fiches/:fid/sections/:sid/fichiers/:fichierId` | take a file off a section | missing | no door unjoins a file: a section write removes nothing by omission |
| `PUT /api/univers/:id/fiches/:fid/illustration` | set the illustration of a sheet | missing | `illustration` of `PATCH /api/v1/univers/:id/fiches/:cle` names a key: an image added on a screen has none |
| `DELETE /api/univers/:id/fiches/:fid/illustration` | remove the illustration of a sheet | door | API `PATCH /api/v1/univers/:id/fiches/:cle` — `illustration: null` |
