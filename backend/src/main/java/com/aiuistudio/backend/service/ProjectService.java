package com.aiuistudio.backend.service;

import com.aiuistudio.backend.dto.CreateProjectRequest;
import com.aiuistudio.backend.dto.CreateVersionRequest;
import com.aiuistudio.backend.dto.UpdateProjectRequest;
import com.aiuistudio.backend.model.Project;
import com.aiuistudio.backend.model.ProjectVersion;
import com.aiuistudio.backend.repository.ProjectRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

@Service
public class ProjectService {
    private final ProjectRepository repository;

    public ProjectService(ProjectRepository repository) {
        this.repository = repository;
    }

    public Project create(CreateProjectRequest req) {
        String name = req.name() == null || req.name().isBlank()
                ? "未命名项目"
                : req.name().trim();

        Project p = new Project();
        p.setId(UUID.randomUUID().toString());
        p.setName(name);
        p.setHtml(req.html() == null ? "" : req.html());
        p.setPrompt(req.prompt() == null ? "" : req.prompt());

        Instant now = Instant.now();
        p.setCreatedAt(now);
        p.setUpdatedAt(now);
        return repository.save(p);
    }

    public List<Project> list() {
        return repository.findAll();
    }

    public Project get(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("项目不存在: " + id));
    }

    public Project update(String id, UpdateProjectRequest req) {
        Project p = get(id);

        if (req.name() != null && !req.name().isBlank()) {
            p.setName(req.name().trim());
        }
        if (req.html() != null) {
            p.setHtml(req.html());
        }

        p.setUpdatedAt(Instant.now());
        return repository.save(p);
    }

    public void delete(String id) {
        if (repository.findById(id).isEmpty()) {
            throw new NoSuchElementException("项目不存在: " + id);
        }
        repository.deleteById(id);
    }

    public ProjectVersion addVersion(String projectId, CreateVersionRequest req) {
        Project p = get(projectId);

        ProjectVersion version = new ProjectVersion(
                UUID.randomUUID().toString(),
                req.html() == null ? p.getHtml() : req.html(),
                req.prompt() == null ? p.getPrompt() : req.prompt(),
                req.message() == null ? "" : req.message(),
                Instant.now()
        );

        p.getVersions().add(version);
        p.setUpdatedAt(Instant.now());
        repository.save(p);
        return version;
    }

    public List<ProjectVersion> listVersions(String projectId) {
        Project p = get(projectId);
        List<ProjectVersion> list = new ArrayList<>(p.getVersions());
        Collections.reverse(list);
        return list;
    }

    public Project rollback(String projectId, String versionId) {
        Project p = get(projectId);

        ProjectVersion target = p.getVersions().stream()
                .filter(v -> v.id().equals(versionId))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("版本不存在: " + versionId));

        p.setHtml(target.html());
        p.setUpdatedAt(Instant.now());
        return repository.save(p);
    }
}
