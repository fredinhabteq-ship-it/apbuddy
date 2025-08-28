CREATE DATABASE IF NOT EXISTS apbuddy;
CREATE DATABASE IF NOT EXISTS temporal;
CREATE DATABASE IF NOT EXISTS temporal_visibility;
CREATE USER IF NOT EXISTS 'apbuddy'@'%' IDENTIFIED BY 'apbuddy';
GRANT ALL PRIVILEGES ON apbuddy.* TO 'apbuddy'@'%';
GRANT ALL PRIVILEGES ON temporal.* TO 'apbuddy'@'%';
GRANT ALL PRIVILEGES ON temporal_visibility.* TO 'apbuddy'@'%';
FLUSH PRIVILEGES;