package com.statesync.common;

import com.statesync.sync.dto.ConflictResponse;

/**
 * Thrown when an optimistic state write conflicts with a newer server version.
 * Carries the persisted conflict details so the client can render a side-by-side
 * resolution view (HTTP 409).
 */
public class StateConflictException extends RuntimeException {

    private final ConflictResponse conflict;

    public StateConflictException(String message, ConflictResponse conflict) {
        super(message);
        this.conflict = conflict;
    }

    public ConflictResponse getConflict() {
        return conflict;
    }
}