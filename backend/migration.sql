-- Run once in MySQL Workbench after selecting civiclens_db.
-- If you already added any of these columns manually, skip that specific ALTER.

ALTER TABLE complaints ADD COLUMN latitude DECIMAL(10,7) NULL;
ALTER TABLE complaints ADD COLUMN longitude DECIMAL(10,7) NULL;
ALTER TABLE complaints ADD COLUMN image_path VARCHAR(500) NULL;
ALTER TABLE complaints ADD COLUMN duplicate_of_id INT NULL;
ALTER TABLE complaints ADD COLUMN duplicate_count INT NOT NULL DEFAULT 0;
ALTER TABLE complaints ADD COLUMN tracking_code VARCHAR(20) NULL;
ALTER TABLE complaints ADD COLUMN assigned_to VARCHAR(150) NULL;

-- Optional index for citizen tracking lookups. Run once.
CREATE UNIQUE INDEX uq_complaints_tracking_code ON complaints (tracking_code);
