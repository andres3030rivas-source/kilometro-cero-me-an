CREATE DATABASE IF NOT EXISTS control_combustible
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE control_combustible;

CREATE TABLE IF NOT EXISTS tanqueos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  uid VARCHAR(128) NOT NULL,
  fecha DATE NOT NULL,
  litros DECIMAL(10,2) NOT NULL,
  precioPorLitro DECIMAL(12,2) NOT NULL,
  odometro DECIMAL(12,2) NOT NULL,
  costoCarga DECIMAL(14,2) NOT NULL,
  consumo DECIMAL(10,3) NULL,
  costoPorKm DECIMAL(12,2) NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_tanqueos_uid_fecha (uid, fecha),
  INDEX idx_tanqueos_uid_odometro (uid, odometro),
  CONSTRAINT chk_litros CHECK (litros > 0),
  CONSTRAINT chk_precio CHECK (precioPorLitro > 0)
) ENGINE=InnoDB;
