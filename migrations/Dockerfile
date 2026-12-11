FROM flyway/flyway:13-alpine

# Copy migrations
COPY ./sql /flyway/sql

# Fake data; Flyway loads it only when FLYWAY_LOCATIONS names it (ADR 0018)
COPY ./seed /flyway/seed

# Non-root user
RUN adduser -D app
USER app

# Health check and startup
HEALTHCHECK CMD info
# Adding repair to see if it fixes migration issues.
CMD ["info", "migrate", "repair"] 
