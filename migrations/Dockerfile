FROM flyway/flyway:13-alpine

# Copy migrations
COPY ./sql /flyway/sql

# Seed data: a Flyway callback in its own location, loaded only where FLYWAY_LOCATIONS lists it (ADR 0020)
COPY ./seed /flyway/seed

# Non-root user
RUN adduser -D app
USER app

# Health check and startup
HEALTHCHECK CMD info
# Adding repair to see if it fixes migration issues.
CMD ["info", "migrate", "repair"] 
