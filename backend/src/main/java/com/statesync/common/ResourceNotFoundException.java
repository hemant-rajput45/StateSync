package com.statesync.common;

/**
 * Thrown when a requested entity does not exist or is inaccessible to the caller (HTTP 404).
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
