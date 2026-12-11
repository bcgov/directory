FROM flyway/flyway:13-alpine

# Copy migrations
COPY ./sql /flyway/sql

# Fake data for local and PR previews. Flyway reads it only when FLYWAY_LOCATIONS names it (default: sql only),
# so the image promoted to TEST and PROD never loads it.
COPY ./seed /flyway/seed

# Non-root user
RUN adduser -D app
USER app

# Health check and startup
HEALTHCHECK CMD info
# Adding repair to see if it fixes migration issues.
CMD ["info", "migrate", "repair"] 
