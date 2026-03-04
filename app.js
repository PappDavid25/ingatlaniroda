import express from "express";
import db from "./db.js";

const app = express();
app.use(express.json());

/*
1. GET /nagy/:terulet
*/
app.get("/nagy/:terulet", (req, res) => {
  const terulet = Number(req.params.terulet);

  const rows = db
    .prepare(
      `
    SELECT
      kozterulet,
      hazszam,
      lakas,
      SUM(hossz * szel) AS terulet
    FROM ingatlan
    JOIN helyiseg ON helyiseg.ingatlanid = ingatlan.id
    GROUP BY ingatlan.id
    HAVING terulet >= ?
  `
    )
    .all(terulet);

  res.json(rows);
});

/*
2. GET /aktivhirdetes
*/
app.get("/aktivhirdetes", (req, res) => {
  const rows = db
    .prepare(
      `
    SELECT
      ingatlan.kozterulet,
      ingatlan.hazszam,
      ingatlan.lakas,
      hirdetes.datum
    FROM hirdetes
    JOIN ingatlan ON ingatlan.id = hirdetes.ingatlanid
    WHERE hirdetes.allapot = 'meghirdetve'
    ORDER BY hirdetes.datum DESC
  `
    )
    .all();

  res.json(rows);
});
/*
3. GET /szobaszam/:darab
*/
app.get("/szobaszam/:darab", (req, res) => {
  const darab = Number(req.params.darab);

  const rows = db
    .prepare(
      `
    SELECT
      kozterulet,
      hazszam,
      lakas
    FROM ingatlan
    JOIN helyiseg ON helyiseg.ingatlanid = ingatlan.id
    GROUP BY ingatlan.id
    HAVING COUNT(helyiseg.id) >= ?
  `
    )
    .all(darab);

  res.json(rows);
});

/*
4. PUT /aratmodosit
*/
app.put("/aratmodosit", (req, res) => {
  const { id, ar } = req.body;

  const ingatlan = db
    .prepare(
      `
    SELECT id FROM ingatlan WHERE id = ?
  `
    )
    .get(id);

  if (!ingatlan) {
    return res.status(404).json({ message: "Nincs ilyen ingatlan" });
  }

  if (ar === undefined || ar === null || isNaN(Number(ar))) {
    return res.status(400).json({ message: "Nem megfelelő ár" });
  }

  if (Number(ar) < 1000000) {
    return res.status(400).json({ message: "Túl alacsony ár" });
  }

  const aktivHirdetes = db
    .prepare(
      `
    SELECT id FROM hirdetes
    WHERE ingatlanid = ? AND allapot = 'meghirdetve'
    ORDER BY datum DESC
    LIMIT 1
  `
    )
    .get(id);

  if (!aktivHirdetes) {
    return res
      .status(404)
      .json({ message: "Nincs aktív hirdetés ehhez az ingatlanhoz" });
  }

  db.prepare(
    `
    UPDATE hirdetes
    SET ar = ?
    WHERE id = ?
  `
  ).run(Number(ar), aktivHirdetes.id);

  res.json({ message: "Ár módosítva" });
});

/*
5. POST /ujhelyiseg
*/
app.post("/ujhelyiseg", (req, res) => {
  const { ingatlanid, hossz, szel, funkcio } = req.body;

  if (!ingatlanid || !hossz || !szel || !funkcio) {
    return res.status(400).json({ message: "Hiányzó adatok." });
  }

  const ingatlan = db
    .prepare(
      `
    SELECT * FROM ingatlan WHERE id = ?
  `
    )
    .get(ingatlanid);

  if (!ingatlan) {
    return res.status(404).json({ message: "Nincs ilyen ingatlan." });
  }

  if (hossz < 1 || hossz > 20 || szel < 1 || szel > 20) {
    return res.status(400).json({ message: "Érvénytelen méret." });
  }

  const ujTerulet = hossz * szel;

  const jelenlegi =
    db
      .prepare(
        `
    SELECT SUM(hossz * szel) AS terulet
    FROM helyiseg
    WHERE ingatlanid = ?
  `
      )
      .get(ingatlanid).terulet || 0;

  if (ujTerulet + jelenlegi > 500) {
    return res.status(400).json({
      message: "A helyiség túl nagy az ingatlanhoz képest.",
    });
  }

  const result = db
    .prepare(
      `
    INSERT INTO helyiseg (ingatlanid, hossz, szel, funkcio)
    VALUES (?, ?, ?, ?)
  `
    )
    .run(ingatlanid, hossz, szel, funkcio);

  res.status(201).json({
    message: "Helyiség sikeresen rögzítve",
    id: result.lastInsertRowid,
  });
});

app.listen(3000, () => {
  console.log("Server fut: http://localhost:3000");
});
