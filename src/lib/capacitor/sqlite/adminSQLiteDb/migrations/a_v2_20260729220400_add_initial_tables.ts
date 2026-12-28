import { SQLiteMigration } from "../../SQLiteMigration";

const a_v2_20260729220400_add_initial_tables = new SQLiteMigration({
  version: 2,
  date: new Date("2026-07-29T21:04:00.000Z"),
  name: "add_initial_tables",
  transaction: [
    {
      statement:
        "CREATE TABLE last_sync (timestamp TEXT PRIMARY KEY, city_id INTEGER, city_name TEXT);",
    },
    {
      //This table is used for the current logged in user access the admin panel while offline
      statement: `CREATE TABLE "current_user" (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          image TEXT,
          username TEXT NOT NULL UNIQUE,
          roles TEXT NOT NULL,
          active INTEGER NOT NULL CHECK (active IN (0, 1))
          );`,
    },
    {
      statement: `CREATE TABLE "user" (
          id TEXT PRIMARY KEY,
          name TEXT,
          email TEXT NOT NULL UNIQUE,
          emailVerified TEXT,
          image TEXT,
          username TEXT NOT NULL UNIQUE,
          roles TEXT NOT NULL,
          active INTEGER NOT NULL CHECK (active IN (0, 1)),
          created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
          );`,
    },
    {
      statement: `CREATE TABLE city (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        state TEXT NOT NULL,
        narrow_administrative_unit_title TEXT,
        intermediate_administrative_unit_title TEXT,
        broad_administrative_unit_title TEXT,
        created_at TEXT,
        updated_at TEXT,
        UNIQUE (name, state)
      )`,
    },
    {
      statement: `CREATE TABLE narrow_administrative_unit(
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        city_id INTEGER NOT NULL REFERENCES city(id),
        UNIQUE (name, city_id)
        )`,
    },
    {
      statement: `CREATE TABLE intermediate_administrative_unit(
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        city_id INTEGER NOT NULL REFERENCES city(id),
        UNIQUE (name, city_id)
        )`,
    },
    {
      statement: `CREATE TABLE broad_administrative_unit(
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        city_id INTEGER NOT NULL REFERENCES city(id),
        UNIQUE (name, city_id)
        )`,
    },
    {
      statement: `CREATE TABLE location_category (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        UNIQUE (name)
      )`,
    },
    {
      statement: `CREATE TABLE location_type (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        UNIQUE (name)
      )`,
    },
    {
      statement: `CREATE TABLE location (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        popular_name TEXT,
        first_street TEXT NOT NULL,
        second_street TEXT,
        third_street TEXT,
        fourth_street TEXT,
        city_id INTEGER NOT NULL REFERENCES city(id),
        is_park INTEGER NOT NULL CHECK (is_park IN (0, 1)),
        inactive_not_found INTEGER NOT NULL CHECK (inactive_not_found IN (0, 1)),
        form_submission_id INTEGER UNIQUE,
        polygon_area REAL,
        type_id INTEGER REFERENCES location_type(id),
        category_id INTEGER REFERENCES location_category(id),
        polygon TEXT,
        is_public INTEGER NOT NULL CHECK (is_public IN (0, 1)),
        main_image_id INTEGER,
        narrow_administrative_unit_id INTEGER REFERENCES narrow_administrative_unit(id),
        intermediate_administrative_unit_id INTEGER REFERENCES intermediate_administrative_unit(id),
        broad_administrative_unit_id INTEGER REFERENCES broad_administrative_unit(id),
        created_at TEXT,
        updated_at TEXT
      )`,
    },
    {
      statement: `CREATE INDEX idx_location_city ON location (city_id);`,
    },
    {
      statement: `CREATE TABLE category (
        id INTEGER PRIMARY KEY,
        form_use TEXT NOT NULL CHECK (form_use IN ('ASSESSMENT', 'TALLY_AND_BEHAVIORAL_MAP')),
        name TEXT NOT NULL,
        optional INTEGER NOT NULL CHECK (optional IN (0, 1)),
        active INTEGER NOT NULL CHECK (active IN (0, 1)),
        notes TEXT,
        allow_geometry_association INTEGER NOT NULL DEFAULT 0 CHECK (allow_geometry_association IN (0, 1)),
        geometry_types TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (form_use, name)
      )`,
    },
    {
      statement: `CREATE TABLE subcategory (
        id INTEGER PRIMARY KEY,
        form_use TEXT NOT NULL CHECK (form_use IN ('ASSESSMENT', 'TALLY_AND_BEHAVIORAL_MAP')),
        name TEXT NOT NULL,
        optional INTEGER NOT NULL CHECK (optional IN (0, 1)),
        active INTEGER NOT NULL CHECK (active IN (0, 1)),
        notes TEXT,
        allow_geometry_association INTEGER NOT NULL DEFAULT 0 CHECK (allow_geometry_association IN (0, 1)),
        geometry_types TEXT NOT NULL DEFAULT '[]',
        category_id INTEGER NOT NULL REFERENCES category(id) ON DELETE CASCADE,
        UNIQUE (form_use, category_id, name)
      )`,
    },
    {
      statement: `CREATE TABLE question (
        id INTEGER PRIMARY KEY,
        form_use TEXT NOT NULL CHECK (form_use IN ('ASSESSMENT', 'TALLY_AND_BEHAVIORAL_MAP')),
        name TEXT NOT NULL,
        icon_key TEXT NOT NULL,
        notes TEXT,
        is_public INTEGER NOT NULL CHECK (is_public IN (0, 1)),
        min_value REAL,
        max_value REAL,
        question_type TEXT NOT NULL CHECK (question_type IN ('WRITTEN', 'OPTIONS', 'BOOLEAN', 'COUNTER', 'ATTACHMENT')),
        character_type TEXT NOT NULL CHECK (character_type IN ('TEXT', 'NUMBER', 'BOOLEAN', 'PERCENTAGE', 'SCALE', 'DATE', 'TIME', 'DATETIME', 'ATTACHMENT')),
        option_type TEXT CHECK (option_type IN ('RADIO', 'CHECKBOX')),
        geometry_types TEXT NOT NULL,
        category_id INTEGER NOT NULL REFERENCES category(id) ON DELETE CASCADE,
        subcategory_id INTEGER REFERENCES subcategory(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (form_use, name, category_id, subcategory_id)
      )`,
    },
    {
      statement: `CREATE INDEX idx_question_name ON question (name);`,
    },
    {
      statement: `CREATE TABLE "option" (
        id INTEGER PRIMARY KEY,
        text TEXT NOT NULL,
        question_id INTEGER NOT NULL REFERENCES question(id) ON DELETE CASCADE,
        is_overridable INTEGER NOT NULL CHECK (is_overridable IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    },
    {
      statement: `CREATE TABLE form (
        id INTEGER PRIMARY KEY,
        form_use TEXT NOT NULL CHECK (form_use IN ('ASSESSMENT', 'TALLY_AND_BEHAVIORAL_MAP')),
        name TEXT NOT NULL,
        archived INTEGER NOT NULL CHECK (archived IN (0, 1)),
        finalized INTEGER NOT NULL CHECK (finalized IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    },
    {
      statement: `CREATE TABLE form_item (
        id INTEGER PRIMARY KEY,
        form_id INTEGER NOT NULL REFERENCES form(id),
        position INTEGER NOT NULL,
        category_id INTEGER NOT NULL REFERENCES category(id),
        subcategory_id INTEGER REFERENCES subcategory(id),
        question_id INTEGER REFERENCES question(id),
        UNIQUE (form_id, category_id, subcategory_id, question_id)
      )`,
    },
    {
      statement: `CREATE TABLE calculation (
        id INTEGER PRIMARY KEY,
        expression TEXT NOT NULL,
        form_id INTEGER NOT NULL REFERENCES form(id) ON DELETE CASCADE,
        target_question_id INTEGER NOT NULL REFERENCES question(id),
        UNIQUE (target_question_id, form_id)
      )`,
    },
    {
      statement: `CREATE TABLE form_submission (
        drive_folder_url TEXT,
        id INTEGER PRIMARY KEY,
        form_id INTEGER NOT NULL REFERENCES form(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        UNIQUE (id, form_id)
      )`,
    },
    {
      statement: `CREATE INDEX form_submission_form_id_idx
        ON form_submission(form_id)`,
    },
    {
      statement: `CREATE TABLE "assessment" (
        id INTEGER PRIMARY KEY,
        exists_remotely INTEGER NOT NULL CHECK (exists_remotely IN (0, 1)),
        start_date TEXT NOT NULL,
        end_date TEXT,
        is_finalized INTEGER NOT NULL CHECK (is_finalized IN (0, 1)),
        is_public INTEGER NOT NULL CHECK (is_public IN (0, 1)),
        user_id TEXT NOT NULL REFERENCES "user"(id),
        location_id INTEGER NOT NULL REFERENCES location(id),
        form_id INTEGER NOT NULL REFERENCES form(id),
        form_submission_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (form_submission_id, form_id),
        FOREIGN KEY (form_submission_id, form_id)
          REFERENCES form_submission(id, form_id)
          ON DELETE RESTRICT
          ON UPDATE CASCADE
      )`,
    },
    {
      statement: `CREATE TABLE response (
        id INTEGER PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id),
        form_submission_id INTEGER NOT NULL REFERENCES form_submission(id) ON DELETE CASCADE ON UPDATE CASCADE,
        question_id INTEGER NOT NULL REFERENCES question(id),
        response TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (form_submission_id, question_id)
      )`,
    },
    {
      statement: `CREATE TABLE response_option (
        id INTEGER PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id),
        form_submission_id INTEGER NOT NULL REFERENCES form_submission(id) ON DELETE CASCADE ON UPDATE CASCADE,
        question_id INTEGER NOT NULL REFERENCES question(id),
        option_id INTEGER REFERENCES "option"(id),
        override_value TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    },
    {
      statement: `CREATE TABLE attachment_response (
        id INTEGER PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id),
        form_submission_id INTEGER NOT NULL REFERENCES form_submission(id) ON DELETE CASCADE ON UPDATE CASCADE,
        question_id INTEGER NOT NULL REFERENCES question(id),
        registered INTEGER NOT NULL CHECK (registered IN (0, 1)),
        uploaded INTEGER NOT NULL CHECK (uploaded IN (0, 1)),
        storage_link TEXT,
        UNIQUE (form_submission_id, question_id)
      );`,
    },
    {
      statement: `CREATE TABLE response_geometry (
        id INTEGER PRIMARY KEY,
        form_submission_id INTEGER NOT NULL REFERENCES form_submission(id) ON DELETE CASCADE ON UPDATE CASCADE,
        question_id INTEGER NOT NULL REFERENCES question(id),
        geometry TEXT,
        description TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    },
    {
      statement: `CREATE INDEX response_geometry_form_submission_id_id_idx
        ON response_geometry (form_submission_id, id)`,
    },
    {
      statement: `CREATE TABLE IF NOT EXISTS form_item_geometry (
        id INTEGER PRIMARY KEY,
        form_item_id INTEGER NOT NULL REFERENCES form_item(id) ON DELETE CASCADE ON UPDATE CASCADE,
        form_submission_id INTEGER NOT NULL REFERENCES form_submission(id) ON DELETE CASCADE ON UPDATE CASCADE,
        geometry TEXT,
        description TEXT,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
    },
    {
      statement: `CREATE INDEX IF NOT EXISTS form_item_geometry_form_submission_id_id_idx
        ON form_item_geometry (form_submission_id, id)`,
    },
    {
      statement: `CREATE TABLE assessment_draft (
        assessment_id PRIMARY KEY,
        draft TEXT
      )`,
    },
    {
      statement: `CREATE TABLE custom_dynamic_icon (
        iconify_json TEXT NOT NULL
      )`,
    },
  ],
});

export default a_v2_20260729220400_add_initial_tables;
