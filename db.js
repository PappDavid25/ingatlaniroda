import Database from "better-sqlite3";
//import fs from "fs";

const db = new Database("ingatlanok.db");

//const sql = fs.readFileSync("./kozvetito-sqlite.sql", "utf8");
//db.exec(sql);

export default db;
