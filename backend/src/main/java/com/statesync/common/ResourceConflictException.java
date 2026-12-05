package com.statesync.common;

/**
 * Thrown when a resource violates uniqueness or optimistic state constraints (HTTP 409).
 */
public class ResourceConflictException extends RuntimeException {

    public ResourceConflictException(String message) {
        super(message);
    }
}
