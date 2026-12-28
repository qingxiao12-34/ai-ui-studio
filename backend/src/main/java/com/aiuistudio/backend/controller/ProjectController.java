package com.aiuistudio.backend.controller;

import com.aiuistudio.backend.dto.ApiResponse;
import com.aiuistudio.backend.dto.CreateProjectRequest;
import com.aiuistudio.backend.dto.CreateVersionRequest;
import com.aiuistudio.backend.dto.UpdateProjectRequest;
import com.aiuistudio.backend.model.Project;
import com.aiuistudio.backend.model.ProjectVersion;
import com.aiuistudio.backend.service.ProjectService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectService service;

    public ProjectController(ProjectService service) {
        this.service = service;
    }

    @PostMapping
    public ApiResponse<Project> create(@RequestBody CreateProjectRequest req) {
        return ApiResponse.ok(service.create(req));
    }

    @GetMapping
    public ApiResponse<List<Project>> list() {
        return ApiResponse.ok(service.list());
    }

    @GetMapping("/{id}")
    public ApiResponse<Project> get(@PathVariable String id) {
        return ApiResponse.ok(service.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<Project> update(
            @PathVariable String id,
            @RequestBody UpdateProjectRequest req
    ) {
        return ApiResponse.ok(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable String id) {
        service.delete(id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/versions")
    public ApiResponse<ProjectVersion> addVersion(
            @PathVariable String id,
            @RequestBody CreateVersionRequest req
    ) {
        return ApiResponse.ok(service.addVersion(id, req));
    }

    @GetMapping("/{id}/versions")
    public ApiResponse<List<ProjectVersion>> listVersions(@PathVariable String id) {
        return ApiResponse.ok(service.listVersions(id));
    }

    @PostMapping("/{id}/versions/{versionId}/rollback")
    public ApiResponse<Project> rollback(
            @PathVariable String id,
            @PathVariable String versionId
    ) {
        return ApiResponse.ok(service.rollback(id, versionId));
    }
}
