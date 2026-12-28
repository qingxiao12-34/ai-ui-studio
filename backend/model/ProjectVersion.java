package com.aiuistudio.backend.model;

import  java.time.Instant;

public record ProjectVersion(
        String id,
        String html,
        String prompt,
        String message,
        Instant createdAt
) {
}