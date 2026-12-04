@echo off
echo Starting Spring Boot Backend (Java 17 + MySQL 8)...
cd /d "%~dp0backend-spring"
mvn spring-boot:run
pause
