package com.aiuistudio.backend.repository;

import com.aiuistudio.backend.model.Project;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Repository
public class ProjectRepository {
    private final Map<String, Project> store = new ConcurrentHashMap<>();

    public Project save(Project project) {
        store.put(project.getId(), project);
        return project;
    }

    public Optional<Project> findById(String id) {
        return Optional.ofNullable(store.get(id));
    }

    public List<Project> findAll() {
        return new ArrayList<>(store.values());
    }

    public void deleteById(String id) {
        store.remove(id);
    }
}
